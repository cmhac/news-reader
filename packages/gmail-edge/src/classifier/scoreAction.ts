/**
 * The `score` action (spec 095, contracts/edge-score.md): score up to 25 first-pass candidates with
 * the newsletter sender model, server-side, so the model never ships to devices. Nothing from the
 * request is stored, and the log line holds counts only.
 */

import { type Deps, shortId } from '../supabase.ts';
import type { Reply } from '../token.ts';
import { score } from './evaluate.ts';
import type { Email } from './featurize.ts';
import { loadBundle } from './load.ts';

export const MAX_CANDIDATES = 25;
const LIMITS = { address: 320, display_name: 200, subject: 300, snippet: 200 } as const;
type Field = keyof typeof LIMITS;

function candidate(raw: unknown): Email | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const out = {} as Record<Field, string>;
  for (const key of Object.keys(LIMITS) as Field[]) {
    const v = r[key] ?? '';
    if (typeof v !== 'string') return null;
    out[key] = Array.from(v).slice(0, LIMITS[key]).join('');
  }
  if (!out.address) return null;
  return out;
}

export async function scoreAction(owner: string, raw: unknown, deps: Deps): Promise<Reply> {
  if (!Array.isArray(raw) || raw.length === 0)
    return { status: 400, body: { error: 'bad-request' } };
  if (raw.length > MAX_CANDIDATES) return { status: 400, body: { error: 'too-many' } };
  const emails = raw.map(candidate);
  if (emails.some((e) => e === null)) return { status: 400, body: { error: 'bad-request' } };
  const bundle = await loadBundle(deps);
  if (bundle === null) {
    deps.log(`gmail-approval score model-unavailable ${shortId(owner)}`);
    return { status: 503, body: { error: 'model-unavailable' } };
  }
  const results = (emails as Email[]).map((e) => score(bundle, e));
  const suggested = results.filter((r) => r.suggest).length;
  deps.log(`gmail-approval score ${results.length} suggested ${suggested} ${shortId(owner)}`);
  return { status: 200, body: { version: bundle.version, results } };
}
