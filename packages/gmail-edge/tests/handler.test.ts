import { describe, expect, it } from 'vitest';
import { createHandler, CORS } from '../src/index.ts';
import { answer, png } from './helpers.ts';
import { fakeDeps, json, type World } from './fakeServer.ts';

function call(world: World, body: unknown, init: RequestInit = {}) {
  const deps = fakeDeps(world);
  const request = new Request('https://proj.supabase.co/functions/v1/gmail-approval', {
    method: 'POST',
    headers: { Authorization: 'Bearer reader', 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
    ...init,
  });
  return { deps, response: createHandler(deps)(request) };
}

async function read(response: Promise<Response>) {
  const r = await response;
  return {
    status: r.status,
    body: (await r.json()) as unknown,
    cors: r.headers.get('access-control-allow-origin'),
  };
}

describe('gmail-approval handler', () => {
  it('answers a CORS preflight', async () => {
    const deps = fakeDeps({});
    const r = await createHandler(deps)(
      new Request('https://x.example.com', { method: 'OPTIONS' }),
    );
    expect(r.status).toBe(204);
    expect(Object.fromEntries(r.headers)).toMatchObject(
      Object.fromEntries(Object.entries(CORS).map(([k, v]) => [k.toLowerCase(), v])),
    );
  });

  it('refuses other methods', async () => {
    const deps = fakeDeps({});
    const r = await createHandler(deps)(new Request('https://x.example.com', { method: 'GET' }));
    expect(r.status).toBe(405);
  });

  it('hands out a token to a signed-in reader', async () => {
    expect(await read(call({}, { action: 'token' }).response)).toEqual({
      status: 200,
      body: { access_token: 'ya29.short', expires_in: 3599 },
      cors: '*',
    });
  });

  it('is 401 without a session and 503 when auth is down', async () => {
    expect((await read(call({ user: json(401, {}) }, { action: 'token' }).response)).status).toBe(
      401,
    );
    expect((await read(call({ user: json(500, {}) }, { action: 'token' }).response)).body).toEqual({
      error: 'unavailable',
      retry_after: 30,
    });
  });

  it('measures pictures for a signed-in reader', async () => {
    const other = () => answer(200, [png(640, 360)]);
    const { deps, response } = call(
      { other },
      { action: 'measure', urls: ['https://cdn.example.com/a.png'] },
    );
    expect((await read(response)).body).toEqual({
      sizes: { 'https://cdn.example.com/a.png': [640, 360] },
    });
    expect(deps.lines).toEqual(['gmail-approval measure 1/1 11111111']);
  });

  it.each([
    ['bad JSON', '{', 'bad-request'],
    ['no action', {}, 'unknown-action'],
    ['null body', 'null', 'unknown-action'],
    ['an unknown action', { action: 'send' }, 'unknown-action'],
    [
      'urls that are not a list',
      { action: 'measure', urls: 'https://a.example.com' },
      'bad-request',
    ],
    ['urls that are not text', { action: 'measure', urls: [1] }, 'bad-request'],
    [
      'too many urls',
      {
        action: 'measure',
        urls: Array.from({ length: 13 }, (_, i) => `https://a.example.com/${i}`),
      },
      'too-many',
    ],
  ])('is 400 for %s', async (_name, body, error) => {
    expect(await read(call({}, body).response)).toEqual({
      status: 400,
      body: { error },
      cors: '*',
    });
  });

  it('is 500 on an unexpected failure, logging nothing about the request', async () => {
    const { deps, response } = call(
      { user: new Response('<html>', { status: 200 }) },
      { action: 'token' },
    );
    expect((await read(response)).status).toBe(500);
    expect(deps.lines).toEqual(['gmail-approval error']);
  });
});
