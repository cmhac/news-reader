/**
 * The gmail-approval Edge Function (spec 089, contracts/edge-function.md): one POST endpoint with three
 * actions, `token`, `measure` and `score` (spec 095), for the reader's own signed-in app. CORS is open because the call
 * carries the reader's session in a header, never a cookie.
 */

import { scoreAction } from './classifier/scoreAction.ts';
import { MAX_PER_LETTER, measure } from './measure.ts';
import { type Deps, sessionOwner, shortId } from './supabase.ts';
import { type Reply, tokenAction } from './token.ts';

export const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Max-Age': '600',
};

function reply({ status, body }: Reply): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

async function measureAction(owner: string, urls: unknown, deps: Deps): Promise<Reply> {
  if (!Array.isArray(urls) || !urls.every((url) => typeof url === 'string')) {
    return { status: 400, body: { error: 'bad-request' } };
  }
  if (urls.length > MAX_PER_LETTER) return { status: 400, body: { error: 'too-many' } };
  const sizes = await measure(urls, { fetch: deps.fetch, userAgent: deps.env.userAgent });
  deps.log(`gmail-approval measure ${Object.keys(sizes).length}/${urls.length} ${shortId(owner)}`);
  return { status: 200, body: { sizes } };
}

async function route(request: Request, deps: Deps): Promise<Reply> {
  const who = await sessionOwner(request.headers.get('authorization'), deps);
  if (who === 'signed-out') return { status: 401, body: { error: 'signed-out' } };
  if (who === 'unavailable')
    return { status: 503, body: { error: 'unavailable', retry_after: 30 } };
  let body: { action?: unknown; urls?: unknown; candidates?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return { status: 400, body: { error: 'bad-request' } };
  }
  if (body?.action === 'token') return tokenAction(who.owner, deps);
  if (body?.action === 'measure') return measureAction(who.owner, body.urls, deps);
  if (body?.action === 'score') return scoreAction(who.owner, body.candidates, deps);
  return { status: 400, body: { error: 'unknown-action' } };
}

export function createHandler(deps: Deps): (request: Request) => Promise<Response> {
  return async (request) => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== 'POST') return reply({ status: 405, body: { error: 'method' } });
    try {
      return reply(await route(request, deps));
    } catch {
      deps.log('gmail-approval error');
      return reply({ status: 500, body: { error: 'error' } });
    }
  };
}
