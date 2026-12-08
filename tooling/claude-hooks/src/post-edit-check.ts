import { execFileSync } from 'node:child_process';
import { extname, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { addContext, run, type HookInput } from './io.js';

export type Exec = (cmd: string, args: string[]) => { code: number; out: string };
export interface Deps {
  root: string;
  exec: Exec;
}

const FORMAT = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.json',
  '.md',
  '.yml',
  '.yaml',
  '.css',
  '.html',
]);
const LINT = new Set(['.ts', '.tsx', '.js', '.jsx']);
const MAX_OUTPUT = 2000;

/* v8 ignore start */
export const realExec: Exec = (cmd, args) => {
  try {
    const out = execFileSync(cmd, args, {
      encoding: 'utf8',
      timeout: 15_000,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { code: 0, out };
  } catch (e) {
    const err = e as { status?: number; stdout?: string; stderr?: string; message: string };
    return { code: err.status ?? 1, out: `${err.stdout ?? ''}${err.stderr ?? ''}` || err.message };
  }
};
/* v8 ignore stop */

function steps(file: string, ext: string): { name: string; cmd: string; args: string[] }[] {
  if (ext === '.py') {
    return [
      { name: 'ruff format', cmd: 'uv', args: ['run', 'ruff', 'format', file] },
      { name: 'ruff check', cmd: 'uv', args: ['run', 'ruff', 'check', file] },
    ];
  }
  const out = [
    {
      name: 'Prettier',
      cmd: 'node_modules/.bin/prettier',
      args: ['--write', '--ignore-unknown', file],
    },
  ];
  if (LINT.has(ext)) {
    out.push({
      name: 'ESLint',
      cmd: 'node_modules/.bin/eslint',
      args: ['--no-warn-ignored', file],
    });
  }
  return out;
}

/** PostToolUse hook: formats and lints only the file that was just edited. */
export function handle(input: HookInput, deps: Deps): string | undefined {
  const toolInput = input['tool_input'];
  const file =
    typeof toolInput === 'object' && toolInput !== null
      ? (toolInput as Record<string, unknown>)['file_path']
      : undefined;
  if (typeof file !== 'string') return undefined;
  const root = resolve(deps.root);
  if (!resolve(file).startsWith(root + sep)) return undefined;
  const ext = extname(file).toLowerCase();
  if (ext !== '.py' && !FORMAT.has(ext)) return undefined;
  const problems: string[] = [];
  for (const step of steps(file, ext)) {
    const result = deps.exec(step.cmd, step.args);
    if (result.code !== 0)
      problems.push(`${step.name} reported problems in ${file}:\n${result.out}`);
  }
  if (problems.length === 0) return undefined;
  return addContext('PostToolUse', problems.join('\n\n').slice(0, MAX_OUTPUT));
}

/* v8 ignore start */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await run((input) =>
    handle(input, {
      root: process.env['CLAUDE_PROJECT_DIR'] ?? String(input['cwd'] ?? '.'),
      exec: realExec,
    }),
  );
}
/* v8 ignore stop */
