// Checks that claim_due_enrichment never hands one entry to two callers, using real concurrent
// connections to the local Supabase stack. Run with `pnpm --filter @news-reader/contracts test:db`.
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const config = {
  host: process.env.PGHOST ?? '127.0.0.1',
  port: Number(process.env.PGPORT ?? 54322),
  user: process.env.PGUSER ?? 'postgres',
  password: process.env.PGPASSWORD ?? 'postgres',
  database: process.env.PGDATABASE ?? 'postgres',
};
const SOURCE = '10000000-0000-4000-8000-0000000c1a01';
const TAG = 'claimtest';

const admin = new pg.Client(config);
const a = new pg.Client(config);
const b = new pg.Client(config);

async function seed(count: number): Promise<void> {
  await admin.query(`delete from public.items where external_id like '${TAG}-%'`);
  await admin.query(
    `insert into public.sources (id, slug, name, homepage_url, domain, paywalled)
     values ($1, 'claimtest', 'Claim test', 'https://claimtest.test', 'claimtest.test', false)
     on conflict (id) do nothing`,
    [SOURCE],
  );
  await admin.query(
    `with n as (select generate_series(1, $1::int) as i),
     ins as (
       insert into public.items (platform, external_id, url, title, source_id)
       select 'news', '${TAG}-' || i, 'https://d' || i || '.claimtest.test/p', 'T' || i, $2::uuid from n
       returning id, external_id
     )
     insert into public.enrichment_queue (item_id, domain, next_attempt_at)
     select id, substr(external_id, length('${TAG}-') + 1) || '.claimtest.test', now() - interval '1 hour' from ins`,
    [count, SOURCE],
  );
}

async function claim(client: pg.Client, rows: number): Promise<string[]> {
  const { rows: out } = await client.query<{ id: string }>(
    "select id from public.claim_due_enrichment($1, interval '10 minutes')",
    [rows],
  );
  return out.map((r) => r.id);
}

beforeAll(async () => {
  await Promise.all([admin.connect(), a.connect(), b.connect()]);
  // Other tests and the seed leave rows behind; only this test's own entries may be due.
  await admin.query(`update public.enrichment_queue set next_attempt_at = now() + interval '1 day'
    where item_id not in (select id from public.items where external_id like '${TAG}-%')`);
});

afterAll(async () => {
  await admin.query(`delete from public.items where external_id like '${TAG}-%'`);
  await admin.query('delete from public.sources where id = $1', [SOURCE]);
  await Promise.all([admin.end(), a.end(), b.end()]);
});

describe('claim_due_enrichment under concurrency', () => {
  it('does not return an entry another open transaction has claimed', async () => {
    await seed(6);
    await a.query('begin');
    const first = await claim(a, 3);
    expect(first).toHaveLength(3);
    const second = await claim(b, 6);
    expect(second.filter((id) => first.includes(id))).toEqual([]);
    expect(second).toHaveLength(3);
    await a.query('commit');
    const none = await claim(b, 6);
    expect(none).toEqual([]);
  });

  it('never returns an entry twice across 100 racing claims', async () => {
    await seed(100);
    const clients = Array.from({ length: 10 }, () => new pg.Client(config));
    await Promise.all(clients.map((c) => c.connect()));
    try {
      const results = await Promise.all(
        Array.from({ length: 100 }, (_, i) => claim(clients[i % clients.length] as pg.Client, 7)),
      );
      // Callers may skip rows another caller holds, so some entries can be left for a later claim.
      const all = results.flat();
      for (let rest = await claim(a, 100); rest.length > 0; rest = await claim(a, 100)) {
        all.push(...rest);
      }
      expect(new Set(all).size).toBe(all.length);
      expect(all.length).toBe(100);
    } finally {
      await Promise.all(clients.map((c) => c.end()));
    }
  });
});
