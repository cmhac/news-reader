import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { stagedFiles } from '../changed-files.js';
import { formatFailure } from '../message.js';
import { loadRequiredEnv, REQUIRED_ENV_FILE } from './required-env.js';

export interface Finding {
  file: string;
  line: number;
  rule: string;
}

const MAX_BYTES = 1_000_000;

/** Shapes of real credentials for the providers this project uses. Values are never printed. */
const SHAPES: [string, RegExp][] = [
  ['private-key-block', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['github-token', /\bgh[pousr]_[A-Za-z0-9]{36,}\b/],
  ['supabase-token', /\b(?:sbp_[a-f0-9]{40}|sb_secret_[A-Za-z0-9_-]{20,})\b/],
  ['render-token', /\brnd_[A-Za-z0-9]{20,}\b/],
  ['resend-key', /\bre_[A-Za-z0-9]{20,}\b/],
  ['google-oauth-secret', /\bGOCSPX-[A-Za-z0-9_-]{20,}\b/],
  ['aws-key-id', /\bAKIA[0-9A-Z]{16}\b/],
  ['jwt', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  [
    'render-deploy-hook',
    /https:\/\/api\.render\.com\/deploy\/srv-[A-Za-z0-9]+\?key=[A-Za-z0-9_-]+/,
  ],
  ['connection-string-credentials', /postgres(?:ql)?:\/\/[^:\s/@]+:[^@\s${}[\]<>]+@/],
];

function isPlaceholder(value: string): boolean {
  const v = value.trim().replace(/^['"]|['"]$/g, '');
  return v === '' || /^(\$|<|\[|env\(|false$|true$)/.test(v);
}

/** Findings in one file's text. `secretNames` are the variables whose values must never be committed. */
export function scanText(file: string, text: string, secretNames: string[]): Finding[] {
  const found: Finding[] = [];
  const lines = text.split('\n');
  const named = secretNames.length ? secretNames.join('|') : null;
  const assign = named ? new RegExp(`^\\s*(?:export\\s+)?(?:${named})\\s*[=:]\\s*(.*)$`) : null;
  const yamlKey = named ? new RegExp(`^\\s*-?\\s*key:\\s*(?:${named})\\s*$`) : null;
  lines.forEach((line, i) => {
    const n = i + 1;
    for (const [rule, re] of SHAPES) {
      if (re.test(line)) found.push({ file, line: n, rule });
    }
    const m = assign?.exec(line);
    if (m && !isPlaceholder(m[1] as string)) found.push({ file, line: n, rule: 'secret-value' });
    if (yamlKey?.test(line)) {
      const next = lines.slice(i + 1, i + 4).find((l) => /^\s*value:/.test(l));
      const value = next?.replace(/^\s*value:/, '');
      if (value !== undefined && !isPlaceholder(value))
        found.push({ file, line: n, rule: 'secret-value' });
    }
  });
  return found;
}

export function scanFiles(root: string, files: string[], secretNames: string[]): Finding[] {
  const out: Finding[] = [];
  for (const file of files) {
    const full = join(root, file);
    if (!existsSync(full) || statSync(full).size > MAX_BYTES) continue;
    const buf = readFileSync(full);
    if (buf.includes(0)) continue;
    out.push(...scanText(file, buf.toString('utf8'), secretNames));
  }
  return out;
}

export function trackedFiles(root: string): string[] {
  const out = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' });
  return out.split('\n').filter(Boolean);
}

export function secretNamesOf(root: string): string[] {
  if (!existsSync(join(root, REQUIRED_ENV_FILE))) return [];
  return loadRequiredEnv(root)
    .filter((v) => v.kind === 'secret')
    .map((v) => v.name);
}

export async function main(args: string[], root = '.'): Promise<number> {
  const paths = args.includes('--paths') ? args.slice(args.indexOf('--paths') + 1) : null;
  const files = paths ?? (args.includes('--all') ? trackedFiles(root) : stagedFiles(root));
  const findings = scanFiles(root, files, secretNamesOf(root));
  if (!findings.length) return 0;
  console.error(
    formatFailure({
      check: `Secrets scan found ${findings.length} possible secret(s):\n  ${findings
        .map((f) => `${f.file}:${f.line}  ${f.rule}`)
        .join('\n  ')}`,
      reproduce: 'pnpm gate secrets --staged   (or --all for every tracked file)',
      fix: [
        'Remove the value from the file; keep only the variable name.',
        'Set the real value by hand in the service that uses it (see docs/setup/manual-setup.md).',
        'If the value was ever committed or pushed, tell Chris so it can be rotated. Removing it from the file does not make it safe.',
      ],
      doNot: [
        'paste the value into a chat message, pull request or commit message',
        'add the file to an allowlist to get past this check',
      ],
    }),
  );
  return 1;
}
