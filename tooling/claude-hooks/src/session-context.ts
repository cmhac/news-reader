import { pathToFileURL } from 'node:url';
import { formatContext, gatherContext, prChecks } from '../../src/feature-context.js';
import { addContext, run, type HookInput } from './io.js';

export interface Deps {
  root: string;
  fetchChecks: () => Promise<string>;
}

/** SessionStart hook: loads the feature context. Never fails the session. */
export async function handle(_input: HookInput, deps: Deps): Promise<string> {
  try {
    const context = await gatherContext(deps.root, deps.fetchChecks);
    return addContext('SessionStart', formatContext(context));
  } catch (e) {
    return addContext(
      'SessionStart',
      `No current feature (${(e as Error).message}). Run pnpm gate feature-context once a feature exists.`,
    );
  }
}

/* v8 ignore start */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await run((input) =>
    handle(input, {
      root: process.env['CLAUDE_PROJECT_DIR'] ?? String(input['cwd'] ?? '.'),
      fetchChecks: prChecks,
    }),
  );
}
/* v8 ignore stop */
