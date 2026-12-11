export interface GitHub {
  repo: string;
  get<T>(path: string): Promise<T>;
  post<T>(path: string, body: unknown): Promise<T>;
  /** DELETE; with ignoreNotFound a 404 (already gone) counts as done. */
  del(path: string, opts?: { ignoreNotFound?: boolean }): Promise<void>;
  /** Response with Link header, for paging. */
  getRaw(urlOrPath: string): Promise<{ data: unknown; next: string | null }>;
}

const API = 'https://api.github.com';

export interface GitHubOptions {
  token: string;
  repo: string;
  fetchImpl?: typeof fetch;
}

/** A small GitHub REST client. The token is the workflow's own GITHUB_TOKEN; nothing is stored. */
export function createGitHub(o: GitHubOptions): GitHub {
  const f = o.fetchImpl ?? fetch;
  const call = async (
    urlOrPath: string,
    method: string,
    body?: unknown,
    ignoreNotFound = false,
  ) => {
    const url = urlOrPath.startsWith('http') ? urlOrPath : `${API}${urlOrPath}`;
    const res = await f(url, {
      method,
      headers: {
        authorization: `Bearer ${o.token}`,
        accept: 'application/vnd.github+json',
        'x-github-api-version': '2022-11-28',
        'user-agent': 'news-reader-ci',
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const text = await res.text();
    if (method === 'DELETE' && res.status === 404 && ignoreNotFound)
      return { data: null, next: null };
    if (!res.ok)
      throw new Error(`GitHub ${res.status} for ${method} ${urlOrPath}: ${text.slice(0, 200)}`);
    const next = /<([^>]+)>;\s*rel="next"/.exec(res.headers.get('link') ?? '')?.[1] ?? null;
    return { data: (text ? JSON.parse(text) : null) as unknown, next };
  };
  return {
    repo: o.repo,
    get: async <T>(p: string) => (await call(p, 'GET')).data as T,
    post: async <T>(p: string, b: unknown) => (await call(p, 'POST', b)).data as T,
    del: async (p, opts) => {
      await call(p, 'DELETE', undefined, opts?.ignoreNotFound ?? false);
    },
    getRaw: (p) => call(p, 'GET'),
  };
}

export async function getPaged<T>(gh: GitHub, path: string): Promise<T[]> {
  const out: T[] = [];
  let next: string | null = path;
  while (next) {
    const page: { data: unknown; next: string | null } = await gh.getRaw(next);
    out.push(...(page.data as T[]));
    next = page.next;
  }
  return out;
}

export async function ensureLabel(
  gh: GitHub,
  name: string,
  color: string,
  description: string,
): Promise<void> {
  try {
    await gh.get(`/repos/${gh.repo}/labels/${encodeURIComponent(name)}`);
  } catch (e) {
    if (!/GitHub 404/.test((e as Error).message)) throw e;
    await gh.post(`/repos/${gh.repo}/labels`, { name, color, description });
  }
}

export interface NewIssue {
  title: string;
  body: string;
  labels: string[];
  assignees: string[];
}

export async function createIssue(
  gh: GitHub,
  issue: NewIssue,
): Promise<{ number: number; html_url: string }> {
  return gh.post(`/repos/${gh.repo}/issues`, issue);
}

export interface PullRef {
  number: number;
  merged_at: string | null;
}

export async function commitPulls(gh: GitHub, sha: string): Promise<PullRef[]> {
  return gh.get(`/repos/${gh.repo}/commits/${sha}/pulls`);
}
