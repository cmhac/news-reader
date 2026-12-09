-- Spec 018: the old feed pipeline (publisher feeds, their run records, the enrichment queue) is gone,
-- and everything other features use is still in place and still enforced.
-- What happens to old rows when the migration runs is rehearsed in
-- packages/contracts/tests/remove-feed-pipeline.test.ts.
begin;
select plan(37);
delete from public.items;
delete from public.sources;
delete from auth.users;

-- removed
select hasnt_table('public', 'feeds', 'the feed list is gone');
select hasnt_table('public', 'feed_runs', 'feed run records are gone');
select hasnt_table('public', 'enrichment_queue', 'the enrichment queue is gone');
select hasnt_column('public', 'items', 'feed_id', 'items no longer point at a feed');
select hasnt_index('public', 'items', 'items_feed_id_idx', 'and the index on that column is gone');
select hasnt_function('public', 'claim_due_feeds', 'the feed claim is gone');
select hasnt_function('public', 'claim_due_enrichment', 'the enrichment claim is gone');
select hasnt_domain('public', 'feed_kind', 'feed kinds are gone');
select hasnt_domain('public', 'feed_run_status', 'feed run statuses are gone');
select hasnt_domain('public', 'enrichment_kind', 'enrichment kinds are gone');
select hasnt_domain('public', 'enrichment_status', 'enrichment statuses are gone');
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and (p.prosrc like '%feed_id%' or p.prosrc like '%enrichment_queue%'
     or p.prosrc like '%public.feeds%')),
  0, 'no function in public still names a removed table or column');

-- kept: the catalogue, items of every platform, newsletters, Gmail, the reader's own follows
select has_table('public', 'sources', 'sources stay');
select has_table('public', 'source_accounts', 'source accounts stay');
select has_table('public', 'items', 'items stay');
select has_table('public', 'item_posts', 'item posts stay');
select has_table('public', 'reader_sources', 'reader source selections stay');
select has_table('public', 'reader_item_state', 'read marks stay');
select has_table('public', 'reader_settings', 'reader settings stay');
select has_table('public', 'newsletter_senders', 'newsletter senders stay');
select has_table('public', 'newsletter_bodies', 'newsletter bodies stay');
select has_table('public', 'gmail_accounts', 'Gmail accounts stay');
select has_table('public', 'google_tokens', 'Google tokens stay');
select has_table('public', 'bluesky_accounts', 'readers'' Bluesky accounts stay');
select has_table('public', 'bluesky_follows', 'readers'' follows stay');
select has_table('public', 'worker_runs', 'worker runs stay');
select has_table('public', 'pipeline_errors', 'the error log stays');
select has_function('public', 'claim_due_bluesky_follows', array['integer', 'interval'], 'the follows claim stays');
select has_view('public', 'feed_items', 'the reader''s feed view stays');

-- the per-platform rule on items was rebuilt without feed_id and still holds
insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.test');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled) values
  ('10000000-0000-4000-8000-000000000001', 's', 'S', 'https://s.test', 's.test', false);
insert into public.newsletter_senders (id, owner_id, address, detected_as, status) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'ok@l.test', 'other', 'approved');
select ok(
  (select pg_get_constraintdef(oid) not like '%feed_id%' from pg_constraint
   where conrelid = 'public.items'::regclass and conname = 'items_platform_fields'),
  'items_platform_fields exists and no longer names feed_id');
select throws_ok($$insert into public.items (platform, external_id, url, title) values ('news','n1','https://s.test/n','No source')$$,
  '23514', null, 'a news item still needs a source');
select throws_ok($$insert into public.items (platform, external_id, url, title, source_id, owner_id, sender_id) values ('newsletter','m0','https://l.test/0','Mixed','10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-0000000000a1','50000000-0000-4000-8000-000000000001')$$,
  '23514', null, 'a newsletter item still cannot carry a source');
select throws_ok($$insert into public.items (platform, external_id, url, title, author_did, author_handle, post_kind, source_id) values ('bluesky','at://x/1','https://bsky.app/1','Mixed','did:plc:one','one.test','original','10000000-0000-4000-8000-000000000001')$$,
  '23514', null, 'a Bluesky item still cannot carry a source');
select throws_ok($$insert into public.items (platform, external_id, url, title, author_did, author_handle, post_kind) values ('bluesky','at://x/2','https://bsky.app/2','Repost','did:plc:one','one.test','repost')$$,
  '23514', null, 'a repost still needs its reposter');

-- storing a batch of items still works for every platform
select is(
  (select count(*)::int from public.insert_items_ignore('[
    {"platform":"news","external_id":"g1","url":"https://s.test/1","title":"News","source_id":"10000000-0000-4000-8000-000000000001","feed_time":"2026-12-09T10:00:00Z"},
    {"platform":"newsletter","external_id":"m1","url":"https://l.test/1","title":"Issue","owner_id":"00000000-0000-4000-8000-0000000000a1","sender_id":"50000000-0000-4000-8000-000000000001","feed_time":"2026-12-09T10:00:00Z"},
    {"platform":"bluesky","external_id":"at://x/3","url":"https://bsky.app/3","title":"Post","author_did":"did:plc:one","author_handle":"one.test","post_kind":"original","feed_time":"2026-12-09T10:00:00Z"}
  ]'::jsonb)),
  3, 'insert_items_ignore stores a news, a newsletter and a Bluesky item');
select is(
  (select count(*)::int from public.insert_items_ignore('[
    {"platform":"news","external_id":"g1","url":"https://s.test/1","title":"News","source_id":"10000000-0000-4000-8000-000000000001","feed_time":"2026-12-09T10:00:00Z","feed_id":"20000000-0000-4000-8000-000000000001"}
  ]'::jsonb)),
  0, 'a repeat is skipped, and a leftover feed_id key in the input is ignored');
select ok(
  (select not (to_jsonb(i) ? 'feed_id') from public.items i where external_id = 'g1'),
  'a stored item has no feed_id');

select * from finish();
rollback;
