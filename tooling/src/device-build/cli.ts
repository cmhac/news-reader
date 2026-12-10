import { appendFileSync } from 'node:fs';
import { type Ctx, errText, realContext } from '../deploy/runner.js';
import { releaseNotes } from './notes.js';
import { buildInfo, formatInfo } from './version.js';
import { webSettings } from './web-env.js';

const USAGE = 'usage: pnpm gate device-build <info, web-env, notes> [options]';

/** Thrown for wrong arguments or setup (exit 2), not a failed check (exit 1). */
class SetupError extends Error {}

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
}

function need(args: string[], name: string): string {
  const v = flag(args, name);
  if (!v) throw new SetupError(`--${name} is required`);
  return v;
}

function appendTo(ctx: Ctx, variable: string, lines: string[]): void {
  const file = ctx.env[variable];
  if (!file) throw new SetupError(`${variable} is not set (run inside GitHub Actions)`);
  appendFileSync(file, `${lines.join('\n')}\n`);
}

function info(args: string[]) {
  const run = Number(need(args, 'run'));
  if (Number.isNaN(run)) throw new SetupError('--run must be a number');
  return buildInfo({
    ref: need(args, 'ref'),
    sha: need(args, 'sha'),
    run,
    updatable: flag(args, 'updatable') === 'true',
  });
}

async function command(args: string[], ctx: Ctx): Promise<number> {
  const [sub, ...rest] = args;
  if (sub === 'info') {
    let lines: string[];
    try {
      lines = formatInfo(info(rest));
    } catch (e) {
      if (e instanceof SetupError) throw e;
      console.error(errText(e));
      return 1;
    }
    lines.forEach((l) => console.log(l));
    if (rest.includes('--github-output')) appendTo(ctx, 'GITHUB_OUTPUT', lines);
    return 0;
  }
  if (sub === 'web-env') {
    let s;
    try {
      s = await webSettings(ctx);
    } catch (e) {
      console.error(errText(e));
      return 1;
    }
    if (s.notice) console.log(`notice: ${s.notice}`);
    console.log(`VITE_SUPABASE_URL=${s.url}`);
    console.log('VITE_SUPABASE_PUBLISHABLE_KEY=***');
    if (rest.includes('--github-env')) {
      appendTo(ctx, 'GITHUB_ENV', [
        `VITE_SUPABASE_URL=${s.url}`,
        `VITE_SUPABASE_PUBLISHABLE_KEY=${s.key}`,
      ]);
    }
    return 0;
  }
  if (sub === 'notes') {
    console.log(releaseNotes(info(rest), need(rest, 'sha'), need(rest, 'repo')));
    return 0;
  }
  throw new SetupError(`unknown subcommand "${sub ?? ''}"`);
}

/** `pnpm gate device-build ...` (spec 031, contracts/device-build-gate.md). */
export async function main(args: string[], ctx: Ctx = realContext()): Promise<number> {
  try {
    return await command(args, ctx);
  } catch (e) {
    console.error(`${errText(e)}\n${USAGE}`);
    return 2;
  }
}
