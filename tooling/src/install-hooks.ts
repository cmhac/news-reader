import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

export interface InstallOptions {
  hasGit: boolean;
  env: Record<string, string | undefined>;
  run: (args: string[]) => number;
}

export interface InstallResult {
  status: 'installed' | 'skipped' | 'failed';
  message: string;
}

export function installHooks(opts: InstallOptions): InstallResult {
  if (opts.env.VERCEL) return { status: 'skipped', message: 'Hooks skipped: Vercel build.' };
  if (!opts.hasGit) return { status: 'skipped', message: 'Hooks skipped: no .git directory.' };
  const code = opts.run(['lefthook', 'install']);
  if (code !== 0) {
    return {
      status: 'failed',
      message:
        'lefthook install failed. Commits would be unprotected. Reproduce: pnpm exec lefthook install. ' +
        'Fix the error shown above. Do not skip this step. If it looks wrong, stop and ask Chris.',
    };
  }
  return { status: 'installed', message: 'Git hooks installed.' };
}

/* v8 ignore start */
if (process.argv[1]?.endsWith('install-hooks.ts')) {
  const result = installHooks({
    hasGit: existsSync('.git'),
    env: process.env,
    // On Windows pnpm is a .cmd shim, which only starts through a shell (device builds, spec 031).
    run: (args) =>
      spawnSync('pnpm', ['exec', ...args], {
        stdio: 'inherit',
        shell: process.platform === 'win32',
      }).status ?? 1,
  });
  console.log(result.message);
  process.exit(result.status === 'failed' ? 1 : 0);
}
/* v8 ignore stop */
