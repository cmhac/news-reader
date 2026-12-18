import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';
import { createHandler } from '../src/index.ts';
import { loadBundle, objectPath, resetBundleCache } from '../src/classifier/load.ts';
import { MAX_CANDIDATES } from '../src/classifier/scoreAction.ts';
import { MODEL_VERSION } from '../src/classifier/version.ts';
import { fakeDeps, json, type World } from './fakeServer.ts';

const tiny = JSON.parse(
  readFileSync(
    fileURLToPath(
      new URL(
        '../../../services/gmail/newsletter-model/tests/fixtures/tiny-bundle.json',
        import.meta.url,
      ),
    ),
    'utf8',
  ),
) as Record<string, unknown>;
const pinned = { ...tiny, version: MODEL_VERSION, cutoff: 0.5 };
const BUNDLE_PATH = `/storage/v1/object/classifier-models/${objectPath(MODEL_VERSION)}`;

function serving(body: () => Response): World {
  return { other: (url) => (url.pathname === BUNDLE_PATH ? body() : json(404, {})) };
}

async function call(world: World, candidates: unknown) {
  const deps = fakeDeps(world);
  const r = await createHandler(deps)(
    new Request('https://proj.supabase.co/functions/v1/gmail-approval', {
      method: 'POST',
      headers: { Authorization: 'Bearer reader' },
      body: JSON.stringify({ action: 'score', candidates }),
    }),
  );
  return { deps, status: r.status, body: (await r.json()) as Record<string, unknown> };
}

const news = {
  address: 'newsletter@news.example.com',
  display_name: 'Harbor Weekly',
  subject: 'Issue #12: city budgets, explained',
  snippet: 'Plus: notes on bike lanes',
};
const shop = {
  address: 'no-reply12@example-shop.com',
  display_name: 'ShopMart',
  subject: 'Your order #4411 has shipped',
};

beforeEach(() => resetBundleCache());

describe('gmail-approval score action', () => {
  it('scores candidates in order with the pinned bundle and logs counts only', async () => {
    const { status, body, deps } = await call(
      serving(() => json(200, pinned)),
      [news, shop],
    );
    expect(status).toBe(200);
    expect(body.version).toBe(MODEL_VERSION);
    const results = body.results as { score: number; suggest: boolean }[];
    expect(results).toHaveLength(2);
    expect(results.map((r) => r.suggest)).toEqual(results.map((r) => r.score >= 0.5));
    expect((results[0] as { score: number }).score).toBeGreaterThan(
      (results[1] as { score: number }).score,
    );
    expect(deps.lines.join('\n')).not.toMatch(/example|Harbor|ShopMart|order/);
    expect(deps.lines.at(-1)).toMatch(/^gmail-approval score 2 suggested \d 11111111$/);
  });

  it('loads the bundle once and caps long fields', async () => {
    const world = serving(() => json(200, pinned));
    const deps = fakeDeps(world);
    expect(await loadBundle(deps)).not.toBeNull();
    expect(await loadBundle(deps)).not.toBeNull();
    expect(deps.fetch).toHaveBeenCalledTimes(1);
    const long = { ...news, subject: 'x'.repeat(5000), display_name: undefined };
    expect((await call(world, [long])).status).toBe(200);
  });

  it('is 503 model-unavailable when the bundle is missing, wrong or broken, then retries', async () => {
    expect(
      (
        await call(
          serving(() => json(404, {})),
          [news],
        )
      ).body,
    ).toEqual({
      error: 'model-unavailable',
    });
    expect(
      (
        await call(
          serving(() => json(200, tiny)),
          [news],
        )
      ).status,
    ).toBe(503);
    expect(
      (
        await call(
          serving(() => json(200, pinned)),
          [news],
        )
      ).status,
    ).toBe(200);
    resetBundleCache();
    const deps = fakeDeps(serving(() => json(200, pinned)));
    expect(await loadBundle(deps, 'other')).toBeNull();
  });

  it.each([
    ['not a list', 'x', 'bad-request'],
    ['empty', [], 'bad-request'],
    ['too many', Array.from({ length: MAX_CANDIDATES + 1 }, () => news), 'too-many'],
    ['not objects', [null], 'bad-request'],
    ['non-string fields', [{ ...news, subject: 3 }], 'bad-request'],
    ['no address', [{ display_name: 'x' }], 'bad-request'],
  ])('refuses %s', async (_name, candidates, error) => {
    const { status, body } = await call(
      serving(() => json(200, pinned)),
      candidates,
    );
    expect(status).toBe(400);
    expect(body).toEqual({ error });
  });
});
