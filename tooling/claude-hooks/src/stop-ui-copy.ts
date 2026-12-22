import { pathToFileURL } from 'node:url';
import { reviewFailure, reviewGaps } from '../../src/ui-copy.js';
import { block, run, type HookInput } from './io.js';

export interface Deps {
  root: string;
  warn: (s: string) => void;
}

/** Stop hook: blocks finishing once while changed interface text has no current copy review. */
export function handle(input: HookInput, { root, warn }: Deps): string | undefined {
  const problems = reviewGaps(root, 'disk');
  if (problems.length === 0) return undefined;
  const message = reviewFailure(problems);
  if (input['stop_hook_active'] === true) {
    warn(message);
    return undefined;
  }
  return block(message);
}

/* v8 ignore start */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await run((input) =>
    handle(input, {
      root: process.env['CLAUDE_PROJECT_DIR'] ?? String(input['cwd'] ?? '.'),
      warn: (s) => process.stderr.write(`${s}\n`),
    }),
  );
}
/* v8 ignore stop */
