import { spawnSync } from 'node:child_process';
import { pushedFiles } from './changed-files.js';
import { loadScopes, SCOPES_FILE, scopesFor } from './scopes.js';

export interface IfScopeArgs {
  scope: string;
  command: string[];
}
export interface IfScopeDeps {
  changedScopes: () => string[];
  spawn: (cmd: string, args: string[]) => { status: number | null; error?: Error | undefined };
}

/* v8 ignore start */
const real: IfScopeDeps = {
  changedScopes: () => scopesFor(pushedFiles(), loadScopes(SCOPES_FILE)),
  spawn: (cmd, args) => spawnSync(cmd, args, { stdio: 'inherit' }),
};
/* v8 ignore stop */

export function parseIfScope(argv: string[]): IfScopeArgs | null {
  const sep = argv.indexOf('--');
  const scope = argv[0];
  if (sep < 1 || !scope || scope === '--' || sep === argv.length - 1) return null;
  return { scope, command: argv.slice(sep + 1) };
}

/**
 * Runs a pre-push check only when its scope changed in the pushed commits.
 * Lefthook's own globs treat a branch with no upstream as "every file changed", so the
 * scope is decided here from the merge base instead, the same way CI decides it.
 */
export async function main(argv: string[], deps: IfScopeDeps = real): Promise<number> {
  const a = parseIfScope(argv);
  if (!a) {
    console.error('Usage: pnpm gate if-scope <scope> -- <command...>');
    return 2;
  }
  if (!deps.changedScopes().includes(a.scope)) {
    console.log(`skipped: no ${a.scope} changes in the pushed commits`);
    return 0;
  }
  const [cmd, ...rest] = a.command as [string, ...string[]];
  const r = deps.spawn(cmd, rest);
  if (r.error || r.status === null) {
    console.error(`Could not start "${cmd}": ${r.error?.message ?? 'no exit status'}`);
    return 2;
  }
  return r.status;
}
