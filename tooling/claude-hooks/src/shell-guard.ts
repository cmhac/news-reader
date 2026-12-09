export interface Violation {
  rule: 'no-verify' | 'lefthook-off' | 'force-push-main' | 'agent-merge' | 'agent-approve';
  reason: string;
}

const REASONS: Record<Violation['rule'], string> = {
  'no-verify':
    'Skipping git hooks (--no-verify, -n) is not allowed. Fix the failure the hook reported instead, and re-run the hook with its reproduce command. If the check looks wrong, stop and ask Chris.',
  'lefthook-off':
    'Turning Lefthook off or pointing git at other hooks is not allowed. Leave the hooks installed and fix what they report. If a hook looks wrong, stop and ask Chris.',
  'force-push-main':
    'Rewriting or deleting main is not allowed. Push your feature branch and open a pull request instead; Chris merges.',
  'agent-merge':
    'Merging is for Chris unless he has given explicit permission that names this pull request. Confirm that permission before merging, and merge only the pull requests it names.',
  'agent-approve':
    'Agents never approve a pull request or enable auto-merge, even with permission to merge. Open the pull request, watch its checks, fix failures, and tell Chris it is ready.',
};

const violation = (rule: Violation['rule']): Violation => ({ rule, reason: REASONS[rule] });

/** Splits a command line into segments of words on ; & && || | and newlines outside quotes. */
export function splitSegments(command: string): string[][] {
  const segments: string[][] = [];
  let words: string[] = [];
  let word = '';
  let inWord = false;
  let quote: '"' | "'" | null = null;
  const endWord = () => {
    if (inWord) words.push(word);
    word = '';
    inWord = false;
  };
  const endSegment = () => {
    endWord();
    if (words.length > 0) segments.push(words);
    words = [];
  };
  for (let i = 0; i < command.length; i++) {
    const c = command[i] as string;
    if (quote) {
      if (c === quote) quote = null;
      else if (c === '\\' && quote === '"' && i + 1 < command.length) word += command[++i];
      else word += c;
    } else if (c === '"' || c === "'") {
      quote = c;
      inWord = true;
    } else if (c === '\\' && i + 1 < command.length) {
      word += command[++i];
      inWord = true;
    } else if (c === ';' || c === '&' || c === '|' || c === '\n') {
      endSegment();
    } else if (c === ' ' || c === '\t') {
      endWord();
    } else {
      word += c;
      inWord = true;
    }
  }
  endSegment();
  return segments;
}

const ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*=/;
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash']);
const MAX_DEPTH = 5;
const basename = (w: string) => w.slice(w.lastIndexOf('/') + 1);

function lefthookEnv(word: string): boolean {
  const [name, value = ''] = [word.slice(0, word.indexOf('=')), word.slice(word.indexOf('=') + 1)];
  if (name === 'LEFTHOOK_EXCLUDE') return true;
  return name === 'LEFTHOOK' && ['0', 'false'].includes(value.toLowerCase());
}

/** Skips git's global options and returns the subcommand and its arguments. */
function gitParts(args: string[]): { sub: string; rest: string[]; hooksPathOverride: boolean } {
  let hooksPathOverride = false;
  let i = 0;
  while (i < args.length) {
    const a = args[i] as string;
    if (a === '-C' || a === '--git-dir' || a === '--work-tree') i += 2;
    else if (a === '-c') {
      if ((args[i + 1] ?? '').toLowerCase().startsWith('core.hookspath=')) hooksPathOverride = true;
      i += 2;
    } else if (a.startsWith('-')) i += 1;
    else break;
  }
  return { sub: args[i] ?? '', rest: args.slice(i + 1), hooksPathOverride };
}

const VALUE_FLAGS = new Set(['m', 'F', 'C', 'c', 'u', 'S', 'e']);

function shortNoVerify(arg: string): boolean {
  if (!/^-[A-Za-z]+$/.test(arg)) return false;
  for (const letter of arg.slice(1)) {
    if (letter === 'n') return true;
    if (VALUE_FLAGS.has(letter)) return false;
  }
  return false;
}

const MAIN_REF = /^(\+)?(.*:)?(refs\/heads\/)?main$/;

function pushViolation(rest: string[]): boolean {
  const forced = rest.some(
    (a) =>
      a === '-f' ||
      a === '--force' ||
      a.startsWith('--force-with-lease') ||
      a === '--force-if-includes',
  );
  const deleting = rest.includes('--delete') || rest.includes('-d');
  const positional = rest.filter((a) => !a.startsWith('-'));
  const refspecs = positional.slice(1);
  const targetsMain = refspecs.some((r) => MAIN_REF.test(r));
  const plusMain = refspecs.some((r) => r.startsWith('+') && MAIN_REF.test(r));
  const deletesMain = refspecs.some((r) => r === ':main' || r === ':refs/heads/main');
  if (deletesMain) return true;
  if (deleting && targetsMain) return true;
  return (forced && targetsMain) || plusMain;
}

function gitViolation(args: string[]): Violation | null {
  const { sub, rest, hooksPathOverride } = gitParts(args);
  if (hooksPathOverride) return violation('lefthook-off');
  if (sub === 'config' && rest.some((a) => a.toLowerCase() === 'core.hookspath'))
    return violation('lefthook-off');
  if (rest.includes('--no-verify')) return violation('no-verify');
  if (sub === 'commit' && rest.some(shortNoVerify)) return violation('no-verify');
  if (sub === 'push' && pushViolation(rest)) return violation('force-push-main');
  return null;
}

function ghViolation(args: string[]): Violation | null {
  const [area, action] = args;
  if (area === 'pr' && action === 'merge')
    return violation(args.includes('--auto') ? 'agent-approve' : 'agent-merge');
  if (area === 'pr' && action === 'review' && args.some((a) => a === '--approve' || a === '-a'))
    return violation('agent-approve');
  if (area === 'api') {
    if (args.some((a) => /auto_merge/.test(a) || /event=APPROVE/i.test(a) || a === 'APPROVE'))
      return violation('agent-approve');
    if (args.some((a) => /\/merge(\b|$)/.test(a))) return violation('agent-merge');
  }
  return null;
}

function segmentViolation(words: string[], depth: number): Violation | null {
  let i = 0;
  if (words[0] === 'export' || words[0] === 'env') i = 1;
  for (; i < words.length && ASSIGNMENT.test(words[i] as string); i++) {
    if (lefthookEnv(words[i] as string)) return violation('lefthook-off');
  }
  const cmd = basename(words[i] ?? '');
  const args = words.slice(i + 1);
  if (SHELLS.has(cmd)) {
    const c = args.findIndex((a) => /^-[a-z]*c[a-z]*$/.test(a));
    const script = c >= 0 ? args[c + 1] : undefined;
    return script ? findViolation(script, depth + 1) : null;
  }
  if (cmd === 'git') return gitViolation(args);
  if (cmd === 'gh') return ghViolation(args);
  if (cmd === 'lefthook' || args.includes('lefthook')) {
    const at = cmd === 'lefthook' ? -1 : args.indexOf('lefthook');
    if (args[at + 1] === 'uninstall') return violation('lefthook-off');
  }
  return null;
}

/** Returns the first forbidden action in a shell command line, or null. */
export function findViolation(command: string, depth = 0): Violation | null {
  if (depth > MAX_DEPTH) return null;
  for (const words of splitSegments(command)) {
    const v = segmentViolation(words, depth);
    if (v) return v;
  }
  return null;
}
