/**
 * The invitations Edge Function (spec 096, contracts/edge-function.md): one POST endpoint with two
 * actions, `invite` and `resend`, for an administrator's signed-in app. It saves or refreshes the
 * invitation, sends its email through Resend, and records whether the email went out.
 */

import { invitationEmail } from './email.ts';
import type { Deps } from './env.ts';
import { send } from './resend.ts';
import { rpc, type RpcResult } from './rpc.ts';

export const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Max-Age': '600',
};

interface Reply {
  status: number;
  body: Record<string, unknown>;
}

interface Saved {
  id: string;
  email: string;
  expires_at: string;
}

const REFUSALS = new Set(['bad_email', 'has_account', 'already_invited']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function reply({ status, body }: Reply): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

/** A refused database call, as the function's answer. */
function refused(result: Extract<RpcResult, { ok: false }>): Reply {
  if (result.status === 401) return { status: 401, body: { error: 'signed-out' } };
  if (result.status === 403) return { status: 403, body: { error: 'admin' } };
  if (result.hint === 'not_found') return { status: 404, body: { error: 'not_found' } };
  if (result.hint !== null && REFUSALS.has(result.hint)) {
    return { status: 400, body: { error: result.hint } };
  }
  return { status: 503, body: { error: 'unavailable' } };
}

function firstRow(rows: unknown): Saved | null {
  const row = Array.isArray(rows) ? (rows[0] as Partial<Saved> | undefined) : undefined;
  return row && typeof row.id === 'string' && typeof row.email === 'string' ? (row as Saved) : null;
}

async function deliver(saved: RpcResult, authorization: string, deps: Deps): Promise<Reply> {
  if (!saved.ok) return refused(saved);
  const invitation = firstRow(saved.rows);
  if (invitation === null) return { status: 503, body: { error: 'unavailable' } };
  const email = invitationEmail(invitation.email, invitation.expires_at, deps.env.appUrl);
  const outcome = await send(
    invitation.email,
    email,
    `invitation-${invitation.id}-${invitation.expires_at}`,
    deps,
  );
  const recorded = await rpc(
    'admin_invitation_sent',
    { p_id: invitation.id, p_ok: outcome === 'sent' },
    authorization,
    deps,
  );
  if (!recorded.ok) deps.log(`invitations: could not record the send (${recorded.status})`);
  deps.log(`invitations: ${outcome}`);
  return outcome === 'sent'
    ? { status: 200, body: { invitation, sent: true } }
    : { status: 200, body: { invitation, sent: false, reason: outcome } };
}

async function route(request: Request, deps: Deps): Promise<Reply> {
  const authorization = request.headers.get('authorization');
  if (authorization === null || !/^Bearer \S+$/.test(authorization)) {
    return { status: 401, body: { error: 'signed-out' } };
  }
  let body: { action?: unknown; email?: unknown; id?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return { status: 400, body: { error: 'bad_request' } };
  }
  if (body?.action === 'invite' && typeof body.email === 'string') {
    const saved = await rpc('admin_invite', { p_email: body.email }, authorization, deps);
    return deliver(saved, authorization, deps);
  }
  if (body?.action === 'resend' && typeof body.id === 'string' && UUID.test(body.id)) {
    const saved = await rpc('admin_resend_invitation', { p_id: body.id }, authorization, deps);
    return deliver(saved, authorization, deps);
  }
  return { status: 400, body: { error: 'bad_request' } };
}

export function createHandler(deps: Deps): (request: Request) => Promise<Response> {
  return async (request) => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== 'POST') return reply({ status: 405, body: { error: 'method' } });
    try {
      return reply(await route(request, deps));
    } catch {
      deps.log('invitations: error');
      return reply({ status: 500, body: { error: 'error' } });
    }
  };
}
