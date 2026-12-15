import { appendFileSync } from 'node:fs';
import { auth } from './auth.js';
import { AUTOMATIONS, changeSet, filesBetween } from './changes.js';
import { functions } from './functions.js';
import { migrate } from './migrate.js';
import { preview } from './preview.js';
import { report, skipRender, validate } from './render.js';
import { type Ctx, realContext } from './runner.js';
import { seed } from './seed.js';
import { renderResult, type Result } from './summary.js';
import { target } from './targets.js';

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
}

export interface Io {
  stdout: (s: string) => void;
  summaryFile?: string;
  outputFile?: string;
}

/** Prints the result, appends it to the job summary, and turns it into an exit code. */
export function finish(result: Result, ctx: Ctx, io: Io): number {
  const text = renderResult(result, ctx.masked);
  io.stdout(text);
  if (io.summaryFile) appendFileSync(io.summaryFile, text + '\n');
  return result.status === 'failed' ? 1 : 0;
}

export function changesCommand(args: string[], ctx: Ctx, io: Io): number {
  const force = args.includes('--force');
  const files = filesBetween(
    ctx.run,
    flag(args, '--before') ?? '',
    flag(args, '--after') ?? 'HEAD',
  );
  // A range that cannot be read (new branch, rewritten history) runs everything: loud, never silent.
  const set = changeSet(files ?? [], force || files === null);
  const lines = AUTOMATIONS.map((a) => `${a}=${set[a]}`).join('\n') + '\n';
  if (io.outputFile) appendFileSync(io.outputFile, lines);
  else io.stdout(lines);
  return 0;
}

export async function run(args: string[], ctx: Ctx, io: Io): Promise<number> {
  const [cmd, ...rest] = args;
  if (cmd === 'changes') return changesCommand(rest, ctx, io);
  const t = target(flag(rest, '--target') ?? 'dev');
  switch (cmd) {
    case 'migrate':
      return finish(await migrate(ctx, t), ctx, io);
    case 'preview': {
      const base = flag(rest, '--base') ?? 'origin/main';
      const diff = ctx.run('git', [
        'diff',
        '--name-status',
        `${base}...HEAD`,
        '--',
        'supabase/migrations',
      ]);
      return finish(
        await preview(ctx, t, {
          changed: diff.stdout.split('\n').filter(Boolean),
          sameRepo: rest.includes('--same-repo'),
        }),
        ctx,
        io,
      );
    }
    case 'render-validate': {
      const base = flag(rest, '--base');
      if (base) {
        const names = ctx.run('git', ['diff', '--name-only', `${base}...HEAD`]).stdout.split('\n');
        if (!names.includes('render.yaml')) return finish(skipRender(t, 'validation'), ctx, io);
      }
      return finish(await validate(ctx, t), ctx, io);
    }
    case 'render':
      return finish(await report(ctx, t), ctx, io);
    case 'seed':
      return finish(await seed(ctx, t), ctx, io);
    case 'auth':
      return finish(await auth(ctx, t), ctx, io);
    case 'functions':
      return finish(await functions(ctx, t), ctx, io);
    default:
      throw new Error(
        'deploy-dev needs one of: changes, migrate, preview, render-validate, render, seed, auth, functions',
      );
  }
}

/* v8 ignore start */
export const main = (args: string[]): Promise<number> =>
  run(args, realContext(), {
    stdout: (s) => process.stdout.write(s),
    summaryFile: process.env.GITHUB_STEP_SUMMARY,
    outputFile: process.env.GITHUB_OUTPUT,
  });
/* v8 ignore stop */
