import { relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { kindOf, loadSettings, problemsWith, stateOf } from '../../src/ui-copy.js';
import { uncovered } from '../../src/ui-copy/review.js';
import { addContext, run, type HookInput } from './io.js';

/** PostToolUse hook: points to the ui-copy skill when an edited file has changed interface text. */
export function handle(input: HookInput, deps: { root: string }): string | undefined {
  const edited = (input['tool_input'] as { file_path?: unknown } | undefined)?.file_path;
  if (typeof edited !== 'string') return undefined;
  const settings = loadSettings();
  const file = relative(resolve(deps.root), resolve(deps.root, edited));
  if (!kindOf(file, settings)) return undefined;
  const list = stateOf(deps.root, 'disk', settings).list.filter((c) => c.file === file);
  if (list.length === 0) return undefined;
  const problems = uncovered(list, null, problemsWith(settings));
  return addContext(
    'PostToolUse',
    [
      `${file} has changed interface text (${list.length} line(s) so far). Use the ui-copy skill for it now, before writing more.`,
      ...(problems.length ? ['These lines break a rule:', ...problems.slice(0, 10)] : []),
    ].join('\n'),
  );
}

/* v8 ignore start */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await run((input) =>
    handle(input, { root: process.env['CLAUDE_PROJECT_DIR'] ?? String(input['cwd'] ?? '.') }),
  );
}
/* v8 ignore stop */
