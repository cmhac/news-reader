export type HookInput = Record<string, unknown>;
export type Handler = (input: HookInput) => Promise<string | undefined> | string | undefined;

export async function readInput(
  stream: AsyncIterable<unknown> = process.stdin,
): Promise<HookInput> {
  let text = '';
  for await (const chunk of stream) text += String(chunk);
  if (!text.trim()) return {};
  const parsed: unknown = JSON.parse(text);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('hook input must be a JSON object');
  }
  return parsed as HookInput;
}

export const deny = (reason: string): string =>
  JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: reason,
    },
  });

/** Asks the person to confirm instead of denying: used where permission can exist but a hook cannot verify it. */
export const ask = (reason: string): string =>
  JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'ask',
      permissionDecisionReason: reason,
    },
  });

export const block = (reason: string): string => JSON.stringify({ decision: 'block', reason });

export const addContext = (event: string, text: string): string =>
  JSON.stringify({ hookSpecificOutput: { hookEventName: event, additionalContext: text } });

export interface RunDeps {
  stdin?: AsyncIterable<unknown>;
  stdout?: (s: string) => void;
  stderr?: (s: string) => void;
  timeoutMs?: number;
}

/** Runs a hook handler. Always returns exit code 0: a hook that breaks must not break the session. */
export async function run(handler: Handler, deps: RunDeps = {}): Promise<number> {
  const out = deps.stdout ?? ((s: string) => process.stdout.write(`${s}\n`));
  const err = deps.stderr ?? ((s: string) => process.stderr.write(`${s}\n`));
  let timer: NodeJS.Timeout | undefined;
  try {
    const input = await readInput(deps.stdin);
    const limit = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('timed out')), deps.timeoutMs ?? 55_000);
    });
    const result = await Promise.race([Promise.resolve(handler(input)), limit]);
    if (result) out(result);
  } catch (e) {
    err(`hook skipped: ${e instanceof Error ? e.message : String(e)}`);
  } finally {
    clearTimeout(timer);
  }
  return 0;
}
