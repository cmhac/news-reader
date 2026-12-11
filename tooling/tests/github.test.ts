import { describe, expect, it, vi } from 'vitest';
import { commitPulls, createGitHub, createIssue, ensureLabel, getPaged } from '../src/github.js';

interface Call {
  url: string;
  method: string;
  body?: unknown;
  auth?: string | null;
}
const fake = (responses: Array<{ status?: number; json?: unknown; link?: string }>) => {
  const calls: Call[] = [];
  const impl = async (url: string | URL | Request, init?: RequestInit) => {
    const r = responses.shift() ?? { status: 500 };
    calls.push({
      url: String(url),
      method: init?.method ?? 'GET',
      ...(init?.body ? { body: JSON.parse(String(init.body)) } : {}),
      auth: new Headers(init?.headers).get('authorization'),
    });
    return new Response(r.status === 204 ? null : JSON.stringify(r.json ?? {}), {
      status: r.status ?? 200,
      headers: r.link ? { link: r.link } : {},
    });
  };
  return {
    calls,
    gh: createGitHub({ token: 't0k', repo: 'o/r', fetchImpl: impl as typeof fetch }),
  };
};

describe('createGitHub', () => {
  it('sends the token and parses JSON', async () => {
    const { gh, calls } = fake([{ json: { ok: 1 } }]);
    expect(await gh.get('/repos/o/r/x')).toEqual({ ok: 1 });
    expect(calls[0]).toMatchObject({
      url: 'https://api.github.com/repos/o/r/x',
      auth: 'Bearer t0k',
    });
  });
  it('posts JSON bodies', async () => {
    const { gh, calls } = fake([{ json: { id: 2 } }]);
    await gh.post('/repos/o/r/issues', { title: 'a' });
    expect(calls[0]).toMatchObject({ method: 'POST', body: { title: 'a' } });
  });
  it('throws with the status and path on an error response', async () => {
    const { gh } = fake([{ status: 403, json: { message: 'nope' } }]);
    await expect(gh.get('/repos/o/r/x')).rejects.toThrow(/403.*\/repos\/o\/r\/x.*nope/);
  });
  it('deletes, and treats 404 as done only when asked', async () => {
    const { gh, calls } = fake([{ status: 204 }, { status: 404 }, { status: 404 }]);
    await gh.del('/repos/o/r/actions/caches/1');
    expect(calls[0]).toMatchObject({ method: 'DELETE', auth: 'Bearer t0k' });
    await gh.del('/repos/o/r/actions/caches/2', { ignoreNotFound: true });
    await expect(gh.del('/repos/o/r/actions/caches/3')).rejects.toThrow(/404/);
  });
  it('exposes the repository', () => {
    expect(fake([]).gh.repo).toBe('o/r');
  });
});

describe('default fetch', () => {
  it('uses the global fetch when none is injected', async () => {
    const stub = vi.fn(async () => new Response('{"g":1}'));
    vi.stubGlobal('fetch', stub);
    try {
      expect(await createGitHub({ token: 't', repo: 'o/r' }).get('/x')).toEqual({ g: 1 });
      expect(stub).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('getPaged', () => {
  it('follows Link headers until there is no next page', async () => {
    const { gh, calls } = fake([
      { json: [1, 2], link: '<https://api.github.com/p?page=2>; rel="next"' },
      { json: [3] },
    ]);
    expect(await getPaged<number>(gh, '/p?per_page=2')).toEqual([1, 2, 3]);
    expect(calls[1]?.url).toBe('https://api.github.com/p?page=2');
  });
});

describe('helpers', () => {
  it('ensureLabel creates a label only when it is missing', async () => {
    const missing = fake([{ status: 404 }, { json: {} }]);
    await ensureLabel(missing.gh, 'merge-audit', 'b60205', 'x');
    expect(missing.calls.map((c) => c.method)).toEqual(['GET', 'POST']);
    const present = fake([{ json: { name: 'merge-audit' } }]);
    await ensureLabel(present.gh, 'merge-audit', 'b60205', 'x');
    expect(present.calls).toHaveLength(1);
  });
  it('ensureLabel rethrows errors other than not found', async () => {
    const { gh } = fake([{ status: 500 }]);
    await expect(ensureLabel(gh, 'a', 'fff', 'x')).rejects.toThrow(/500/);
  });
  it('createIssue posts title, body, labels and assignees', async () => {
    const { gh, calls } = fake([{ json: { number: 9, html_url: 'u' } }]);
    expect(
      await createIssue(gh, { title: 't', body: 'b', labels: ['l'], assignees: ['cmhac'] }),
    ).toEqual({
      number: 9,
      html_url: 'u',
    });
    expect(calls[0]?.body).toEqual({ title: 't', body: 'b', labels: ['l'], assignees: ['cmhac'] });
  });
  it('commitPulls lists the pull requests a commit belongs to', async () => {
    const { gh, calls } = fake([{ json: [{ number: 6, merged_at: '2026-12-08T00:00:00Z' }] }]);
    expect(await commitPulls(gh, 'abc')).toEqual([
      { number: 6, merged_at: '2026-12-08T00:00:00Z' },
    ]);
    expect(calls[0]?.url).toContain('/repos/o/r/commits/abc/pulls');
  });
});
