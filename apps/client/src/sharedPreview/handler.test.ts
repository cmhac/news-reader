import { describe, expect, it, vi } from 'vitest';
import { handleSharedPreview, type PreviewDeps } from './handler';

const TOKEN = 'a'.repeat(64);
const PAGE =
  '<!doctype html><html><head><title>News reader</title></head><body><div id="root"></div></body></html>';
const ENV = { VITE_SUPABASE_URL: 'https://db.test', VITE_SUPABASE_PUBLISHABLE_KEY: 'pub-key' };

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function deps(over: Partial<{ rpc: Response | Error; page: Response | Error }> = {}) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const rpc =
    over.rpc ??
    json([
      { sender_name: 'The Brief', subject: 'Monday news', image_url: 'https://img.test/a.png' },
    ]);
  const page =
    over.page ?? new Response(PAGE, { status: 200, headers: { 'content-type': 'text/html' } });
  const fetchFn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    calls.push({ url: u, init });
    const answer = u.includes('/rest/v1/rpc/') ? rpc : page;
    if (answer instanceof Error) throw answer;
    return answer.clone();
  });
  const d: PreviewDeps = { fetch: fetchFn as unknown as typeof fetch, env: ENV };
  return { d, calls };
}

const req = (token = TOKEN, host = 'app.test') => ({ token, host });

describe('handleSharedPreview', () => {
  it('rewrites the page for a live link', async () => {
    const { d, calls } = deps();
    const res = await handleSharedPreview(req(), d);
    expect(res.status).toBe(200);
    expect(res.headers['Cache-Control']).toBe('no-store');
    expect(res.headers['Content-Type']).toBe('text/html; charset=utf-8');
    expect(res.body).toContain('<title>Monday news</title>');
    expect(res.body).toContain('og:image');
    expect(res.body).toContain('https://app.test/shared/' + TOKEN);
    const rpc = calls.find((c) => c.url.includes('/rest/v1/rpc/'))!;
    expect(rpc.url).toBe('https://db.test/rest/v1/rpc/shared_newsletter_preview');
    expect(rpc.init?.method).toBe('POST');
    expect(JSON.parse(String(rpc.init?.body))).toEqual({ p_token: TOKEN });
    expect((rpc.init?.headers as Record<string, string>).apikey).toBe('pub-key');
    expect(calls.find((c) => !c.url.includes('/rest/v1/'))!.url).toBe(
      'https://app.test/index.html',
    );
  });

  it('serves the plain page and never asks the database for a malformed token', async () => {
    const { d, calls } = deps();
    const res = await handleSharedPreview(req('nope'), d);
    expect(res.body).toBe(PAGE);
    expect(calls.some((c) => c.url.includes('/rest/v1/'))).toBe(false);
  });

  it.each([
    ['no rows', json([])],
    ['a database error', json({ message: 'boom' }, 500)],
    ['a network error', new Error('down')],
    ['a bad body', new Response('<<<', { status: 200 })],
    ['a non-list body', json({ not: 'a list' })],
  ])('serves the plain page for %s', async (_name, rpc) => {
    const { d } = deps({ rpc });
    const res = await handleSharedPreview(req(), d);
    expect(res.status).toBe(200);
    expect(res.body).toBe(PAGE);
    expect(res.body).not.toContain('og:');
  });

  it('serves the plain page when the settings are missing', async () => {
    const { d, calls } = deps();
    const res = await handleSharedPreview(req(), { ...d, env: {} });
    expect(res.body).toBe(PAGE);
    expect(calls.some((c) => c.url.includes('/rest/v1/'))).toBe(false);
  });

  it('accepts the unprefixed setting names', async () => {
    const { d, calls } = deps();
    await handleSharedPreview(req(), {
      ...d,
      env: { SUPABASE_URL: 'https://db2.test/', SUPABASE_PUBLISHABLE_KEY: 'k' },
    });
    expect(calls.some((c) => c.url.startsWith('https://db2.test/rest/v1/rpc/'))).toBe(true);
  });

  it('passes the preview row through the card rules', async () => {
    const { d } = deps({
      rpc: json([{ sender_name: 'S', subject: '<b>x</b>', image_url: 'javascript:1' }]),
    });
    const res = await handleSharedPreview(req(), d);
    expect(res.body).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(res.body).not.toContain('og:image');
  });

  it('reports a failure when the page itself cannot be read', async () => {
    for (const page of [new Error('down'), new Response('x', { status: 404 })]) {
      const { d } = deps({ page });
      const res = await handleSharedPreview(req(), d);
      expect(res.status).toBe(502);
      expect(res.body).not.toContain('Monday');
    }
  });

  it('refuses a host that is not a plain host name', async () => {
    const { d, calls } = deps();
    const res = await handleSharedPreview(req(TOKEN, 'evil.test/path?x'), d);
    expect(res.status).toBe(400);
    expect(calls).toHaveLength(0);
  });
});

describe('files Vercel runs as plain Node modules', () => {
  // Vercel runs api/ files with Node's own module loader, which needs the .js ending on relative imports.
  it.each(['../../api/shared-preview.ts', './handler.ts'])(
    '%s imports its neighbours with .js',
    async (file) => {
      const { readFileSync } = await import('node:fs');
      const text = readFileSync(new URL(file, import.meta.url), 'utf8');
      const relative = [...text.matchAll(/from '(\.[^']*)'/g)].map((m) => m[1]!);
      expect(relative.length).toBeGreaterThan(0);
      for (const spec of relative) expect(spec).toMatch(/\.js$/);
    },
  );
});
