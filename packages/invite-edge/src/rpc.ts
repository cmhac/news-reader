/**
 * Database calls made as the signed-in administrator (their own token), so the admin functions'
 * own checks decide who may invite. The function holds no key that could do more.
 */

import type { Deps } from './env.ts';

export type RpcResult =
  { ok: true; rows: unknown } | { ok: false; status: number; hint: string | null };

export async function rpc(
  name: string,
  args: Record<string, unknown>,
  authorization: string,
  deps: Deps,
): Promise<RpcResult> {
  let response: Response;
  try {
    response = await deps.fetch(`${deps.env.supabaseUrl}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: {
        apikey: deps.env.publishableKey,
        Authorization: authorization,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
    });
  } catch {
    return { ok: false, status: 503, hint: null };
  }
  const body = (await response.json().catch(() => null)) as { hint?: unknown } | null;
  if (response.status >= 200 && response.status < 300) return { ok: true, rows: body };
  const hint = typeof body?.hint === 'string' ? body.hint : null;
  return { ok: false, status: response.status, hint };
}
