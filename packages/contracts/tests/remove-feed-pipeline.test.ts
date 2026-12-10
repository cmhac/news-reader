// Rehearses spec 018's removal migration on old-version rows, against the local Supabase stack.
// Inside one transaction: put the old shape back (fixtures-db/pre-018-feed-pipeline.sql), load rows
// the old poller and enricher would have stored next to rows other features own, run the migration
// file itself, check what is gone and what survived, then roll everything back.
// Run with `pnpm --filter @news-reader/contracts test:db`.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const HERE = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS = resolve(HERE, '../../../supabase/migrations');
const migrationFile = readdirSync(MIGRATIONS).find((f) => f.endsWith('_remove_feed_pipeline.sql'));
const migration = readFileSync(join(MIGRATIONS, String(migrationFile)), 'utf8');
const oldShape = readFileSync(join(HERE, 'fixtures-db/pre-018-feed-pipeline.sql'), 'utf8');

const db = new pg.Client({
  host: process.env.PGHOST ?? '127.0.0.1',
  port: Number(process.env.PGPORT ?? 54322),
  user: process.env.PGUSER ?? 'postgres',
  password: process.env.PGPASSWORD ?? 'postgres',
  database: process.env.PGDATABASE ?? 'postgres',
});

const READER = '00000000-0000-4000-8000-0000000018a1';
const SOURCE = '10000000-0000-4000-8000-0000000018a1';
const FEED = '20000000-0000-4000-8000-0000000018a1';
const NEWS = '30000000-0000-4000-8000-0000000018a1';
const LETTER = '30000000-0000-4000-8000-0000000018a2';
const POST = '30000000-0000-4000-8000-0000000018a3';
const SENDER = '50000000-0000-4000-8000-0000000018a1';

const OLD_ROWS = `
  insert into auth.users (id, instance_id, aud, role, email) values
    ('${READER}', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rehearsal@example.test');
  insert into public.sources (id, slug, name, homepage_url, domain, paywalled) values
    ('${SOURCE}', 'rehearsal-old', 'Old outlet', 'https://old.example.test', 'old.example.test', true);
  insert into public.feeds (id, source_id, kind, url) values
    ('${FEED}', '${SOURCE}', 'rss', 'https://old.example.test/rss');
  insert into public.items (id, platform, external_id, url, title, source_id, feed_id) values
    ('${NEWS}', 'news', 'old-1', 'https://old.example.test/a', 'Old story', '${SOURCE}', '${FEED}');
  insert into public.enrichment_queue (item_id, domain) values ('${NEWS}', 'old.example.test');
  insert into public.worker_runs (id, service, instance) values
    ('40000000-0000-4000-8000-0000000018a1', 'news', 'rehearsal');
  insert into public.feed_runs (feed_id, worker_run_id, status) values
    ('${FEED}', '40000000-0000-4000-8000-0000000018a1', 'success');
  insert into public.reader_sources (owner_id, source_id) values ('${READER}', '${SOURCE}');
  insert into public.newsletter_senders (id, owner_id, address, detected_as, status) values
    ('${SENDER}', '${READER}', 'rehearsal@letters.example.test', 'other', 'approved');
  insert into public.items (id, platform, external_id, url, title, owner_id, sender_id) values
    ('${LETTER}', 'newsletter', 'rehearsal-mail', 'https://letters.example.test/1', 'Issue', '${READER}', '${SENDER}');
  insert into public.bluesky_accounts (owner_id, handle, did) values
    ('${READER}', 'rehearsal.example.test', 'did:plc:rehearsalreader');
  insert into public.bluesky_follows (owner_id, did, handle, selected) values
    ('${READER}', 'did:plc:rehearsalfollow', 'follow.example.test', true);
  insert into public.items (id, platform, external_id, url, title, author_did, author_handle, post_kind) values
    ('${POST}', 'bluesky', 'at://did:plc:rehearsalfollow/app.bsky.feed.post/1', 'https://bsky.example.test/1', 'A post', 'did:plc:rehearsalfollow', 'follow.example.test', 'original');
  insert into public.reader_item_state (owner_id, item_id) values
    ('${READER}', '${NEWS}'), ('${READER}', '${LETTER}'), ('${READER}', '${POST}');
`;

async function count(sql: string): Promise<number> {
  const { rows } = await db.query<{ n: number }>(`select count(*)::int as n from ${sql}`);
  return (rows[0] as { n: number }).n;
}

async function exists(kind: 'table' | 'function' | 'domain', name: string): Promise<boolean> {
  const where = {
    table: `pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = '${name}'`,
    function: `pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = '${name}'`,
    domain: `pg_type t join pg_namespace n on n.oid = t.typnamespace where n.nspname = 'public' and t.typname = '${name}'`,
  }[kind];
  return (await count(where)) > 0;
}

beforeAll(async () => {
  await db.connect();
  await db.query('begin');
  await db.query(oldShape);
  await db.query(OLD_ROWS);
});

afterAll(async () => {
  await db.query('rollback');
  await db.end();
});

describe('the removal migration of spec 018, rehearsed on old-version rows', () => {
  it('starts from a database that holds old-version rows', async () => {
    expect(migrationFile).toBeDefined();
    expect(await count(`public.items where platform = 'news' and feed_id is not null`)).toBe(1);
    expect(await count('public.enrichment_queue')).toBe(1);
    expect(await count('public.feed_runs')).toBe(1);
    expect(await count(`public.reader_item_state where owner_id = '${READER}'`)).toBe(3);
  });

  it('applies cleanly', async () => {
    await expect(db.query(migration)).resolves.toBeDefined();
  });

  it('deletes every news item and source of the old version, with what pointed at them', async () => {
    expect(await count(`public.items where platform = 'news'`)).toBe(0);
    expect(await count('public.sources')).toBe(0);
    expect(await count('public.source_accounts')).toBe(0);
    expect(await count('public.reader_sources')).toBe(0);
    expect(await count(`public.reader_item_state where item_id = '${NEWS}'`)).toBe(0);
  });

  it('removes the old tables, column, functions and value types', async () => {
    for (const table of ['feeds', 'feed_runs', 'enrichment_queue'])
      expect(await exists('table', table), table).toBe(false);
    for (const fn of ['claim_due_feeds', 'claim_due_enrichment'])
      expect(await exists('function', fn), fn).toBe(false);
    for (const domain of ['feed_kind', 'feed_run_status', 'enrichment_kind', 'enrichment_status'])
      expect(await exists('domain', domain), domain).toBe(false);
    expect(
      await count(
        `information_schema.columns where table_schema = 'public' and table_name = 'items' and column_name = 'feed_id'`,
      ),
    ).toBe(0);
  });

  it('leaves newsletters, readers, their follows and their read marks alone', async () => {
    expect(await count(`auth.users where id = '${READER}'`)).toBe(1);
    expect(await count(`public.newsletter_senders where id = '${SENDER}'`)).toBe(1);
    expect(await count(`public.items where id = '${LETTER}' and platform = 'newsletter'`)).toBe(1);
    expect(await count(`public.items where id = '${POST}' and platform = 'bluesky'`)).toBe(1);
    expect(await count(`public.bluesky_accounts where owner_id = '${READER}'`)).toBe(1);
    expect(await count(`public.bluesky_follows where owner_id = '${READER}'`)).toBe(1);
    expect(
      await count(
        `public.reader_item_state where owner_id = '${READER}' and item_id in ('${LETTER}', '${POST}')`,
      ),
    ).toBe(2);
    expect(await count(`public.worker_runs where instance = 'rehearsal'`)).toBe(1);
  });

  it('keeps the per-platform rule on items', async () => {
    await db.query('savepoint rule');
    await expect(
      db.query(
        `insert into public.items (platform, external_id, url, title) values ('news', 'no-source', 'https://old.example.test/x', 'No source')`,
      ),
    ).rejects.toMatchObject({ code: '23514' });
    await db.query('rollback to savepoint rule');
  });
});
