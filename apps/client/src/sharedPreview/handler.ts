import { buildCard, renderPreviewPage, type PreviewRow } from './preview.js';

/** Spec 145: the work behind /shared/:token, kept free of Vercel types so it can be tested. */
export interface PreviewDeps {
  fetch: typeof fetch;
  env: Record<string, string | undefined>;
}

export interface PreviewRequest {
  token: string;
  host: string;
}

export interface PreviewResponse {
  status: number;
  headers: Record<string, string>;
  body: string;
}

const TOKEN = /^[0-9a-f]{64}$/;
const HOST = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?$/i;

const HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, noarchive',
  'Referrer-Policy': 'no-referrer',
};

/** The newsletter's preview row, or null for anything but one live row (never throws). */
async function readPreview(token: string, deps: PreviewDeps): Promise<PreviewRow | null> {
  const base = deps.env.VITE_SUPABASE_URL ?? deps.env.SUPABASE_URL;
  const key = deps.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? deps.env.SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) return null;
  try {
    const res = await deps.fetch(
      `${base.replace(/\/$/, '')}/rest/v1/rpc/shared_newsletter_preview`,
      {
        method: 'POST',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ p_token: token }),
      },
    );
    if (!res.ok) return null;
    const rows: unknown = await res.json();
    if (!Array.isArray(rows) || rows.length !== 1) return null;
    return rows[0] as PreviewRow;
  } catch {
    return null;
  }
}

/**
 * The app's own page, with the newsletter's card tags added for a live link. Every other case
 * (malformed token, link off, unknown, any failure) gives the page unchanged, so the in-browser
 * page decides what a visitor sees exactly as before.
 */
export async function handleSharedPreview(
  req: PreviewRequest,
  deps: PreviewDeps,
): Promise<PreviewResponse> {
  if (!HOST.test(req.host)) return { status: 400, headers: HEADERS, body: 'Bad request' };
  let page: string;
  try {
    const res = await deps.fetch(`https://${req.host}/index.html`);
    if (!res.ok) throw new Error(String(res.status));
    page = await res.text();
  } catch {
    return { status: 502, headers: HEADERS, body: 'Couldn’t load the page' };
  }
  const row = TOKEN.test(req.token) ? await readPreview(req.token, deps) : null;
  const body = row
    ? renderPreviewPage(page, buildCard(row), `https://${req.host}/shared/${req.token}`)
    : page;
  return { status: 200, headers: HEADERS, body };
}
