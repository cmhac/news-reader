import { spawnSync } from 'node:child_process';
import { formatFailure } from './message.js';

export interface RunArgs {
  name: string;
  reproduce: string;
  fix: string[];
  doNot: string[];
  command: string[];
}

export function parseArgs(argv: string[]): RunArgs | null {
  const sep = argv.indexOf('--');
  if (sep < 0) return null;
  const opts = argv.slice(0, sep);
  const command = argv.slice(sep + 1);
  const out: RunArgs = { name: '', reproduce: '', fix: [], doNot: [], command };
  for (let i = 0; i < opts.length; i += 2) {
    const v = opts[i + 1] ?? '';
    if (opts[i] === '--name') out.name = v;
    else if (opts[i] === '--reproduce') out.reproduce = v;
    else if (opts[i] === '--fix') out.fix.push(v);
    else if (opts[i] === '--do-not') out.doNot.push(v);
  }
  return out.name && command.length ? out : null;
}

/** Runs a check; on failure prints the standard four-part message. */
export async function main(argv: string[]): Promise<number> {
  const a = parseArgs(argv);
  if (!a) {
    console.error(
      'Usage: pnpm gate run --name <check> --reproduce <cmd> --fix <step> [--do-not <x>] -- <command...>',
    );
    return 2;
  }
  const [cmd, ...rest] = a.command as [string, ...string[]];
  const r = spawnSync(cmd, rest, { stdio: 'inherit' });
  if (r.error) {
    console.error(`Could not start "${cmd}": ${r.error.message}`);
    return 2;
  }
  if (r.status === 0) return 0;
  console.error(
    formatFailure({
      check: a.name,
      reproduce: a.reproduce || a.command.join(' '),
      fix: a.fix.length
        ? a.fix
        : [
            'Read the output above and fix the cause.',
            'Add a regression test for any bug you fix.',
          ],
      doNot: a.doNot,
    }),
  );
  return 1;
}
