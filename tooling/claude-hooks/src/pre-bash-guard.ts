import { pathToFileURL } from 'node:url';
import { ask, deny, run, type HookInput } from './io.js';
import { findViolation } from './shell-guard.js';

export function handle(input: HookInput): string | undefined {
  const toolInput = input['tool_input'];
  const command =
    typeof toolInput === 'object' && toolInput !== null
      ? (toolInput as Record<string, unknown>)['command']
      : undefined;
  if (typeof command !== 'string') return undefined;
  const v = findViolation(command);
  if (!v) return undefined;
  const text = `${v.reason} (rule: ${v.rule})`;
  return v.rule === 'agent-merge' ? ask(text) : deny(text);
}

/* v8 ignore start */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await run(handle);
}
/* v8 ignore stop */
