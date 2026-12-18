/**
 * Load the pinned model bundle from the private `classifier-models` bucket (spec 095 R5), once per
 * Edge Function instance. Only the project's secret key can read the bucket. A failed load is not
 * remembered, so the next call tries again; until then callers fall back to rules (FR-009).
 */

import { type Deps, serviceHeaders } from '../supabase.ts';
import { type Bundle, parseBundle } from './evaluate.ts';
import { MODEL_VERSION } from './version.ts';

export const BUCKET = 'classifier-models';
export const objectPath = (version: string): string => `newsletter-sender/${version}.json`;

let cached: { version: string; bundle: Promise<Bundle> } | null = null;

/** Forget the loaded bundle (tests). */
export function resetBundleCache(): void {
  cached = null;
}

async function fetchBundle(version: string, deps: Deps): Promise<Bundle> {
  const url = `${deps.env.supabaseUrl}/storage/v1/object/${BUCKET}/${objectPath(version)}`;
  const response = await deps.fetch(url, { headers: serviceHeaders(deps.env.secretKey) });
  if (response.status !== 200) throw new Error(`bundle ${response.status}`);
  return parseBundle(await response.json(), version);
}

/** The bundle, or null when it can't be loaded (missing, unreadable, wrong version). */
export async function loadBundle(deps: Deps, version = MODEL_VERSION): Promise<Bundle | null> {
  if (cached === null || cached.version !== version) {
    cached = { version, bundle: fetchBundle(version, deps) };
  }
  try {
    return await cached.bundle;
  } catch {
    cached = null;
    return null;
  }
}
