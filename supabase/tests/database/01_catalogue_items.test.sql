begin;
select plan(17);
-- The local seed holds fake rows; these tests run on an empty database inside the transaction.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@example.test');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled)
  values ('10000000-0000-4000-8000-000000000001', 'example', 'Example', 'https://example.test', 'example.test', false);
insert into public.feeds (id, source_id, kind, url)
  values ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'rss', 'https://example.test/rss');

-- catalogue is read by any signed-in reader and written by nobody but the service
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select is((select count(*)::int from public.sources), 1, 'reader reads sources');
select is((select count(*)::int from public.feeds), 1, 'reader reads feeds');
select throws_ok($$insert into public.sources (slug, name, homepage_url, domain, paywalled) values ('x','X','https://x.test','x.test',false)$$,
  '42501', null, 'reader cannot write sources');
select throws_ok($$update public.feeds set active = false$$, '42501', null, 'reader cannot write feeds');
reset role;
set local role anon;
select throws_ok($$select 1 from public.sources$$, '42501', null, 'anon cannot read sources');
reset role;

-- news items
insert into public.items (platform, external_id, url, title, source_id, published_at, first_seen_at)
  values ('news', 'g1', 'https://example.test/1', 'One', '10000000-0000-4000-8000-000000000001', '2026-12-01T10:00:00Z', '2026-12-02T10:00:00Z');
select is((select feed_time from public.items where external_id = 'g1'), '2026-12-01T10:00:00Z'::timestamptz, 'feed_time is the publish time');
insert into public.items (platform, external_id, url, title, source_id, published_at, first_seen_at)
  values ('news', 'g2', 'https://example.test/2', 'Two', '10000000-0000-4000-8000-000000000001', '2026-12-09T10:00:00Z', '2026-12-02T10:00:00Z');
select is((select feed_time from public.items where external_id = 'g2'), '2026-12-02T10:00:00Z'::timestamptz, 'future publish time is clamped to first_seen_at');
insert into public.items (platform, external_id, url, title, source_id, first_seen_at)
  values ('news', 'g3', 'https://example.test/3', 'Three', '10000000-0000-4000-8000-000000000001', '2026-12-03T10:00:00Z');
select is((select feed_time from public.items where external_id = 'g3'), '2026-12-03T10:00:00Z'::timestamptz, 'no publish time uses first_seen_at');
select throws_ok($$insert into public.items (platform, external_id, url, title, source_id) values ('news','g1','https://example.test/1','Dup','10000000-0000-4000-8000-000000000001')$$,
  '23505', null, 'same story from the same outlet twice is refused');
select throws_ok($$update public.items set feed_time = now() where external_id = 'g1'$$, '23514', null, 'feed_time cannot change');
select throws_ok($$update public.items set first_seen_at = now() where external_id = 'g1'$$, '23514', null, 'first_seen_at cannot change');
select lives_ok($$update public.items set title = 'One (updated)' where external_id = 'g1'$$, 'an updated article keeps its place');
select throws_ok($$insert into public.items (platform, external_id, url, title) values ('news','n1','https://example.test/n','No source')$$,
  '23514', null, 'a news item needs a source');
select throws_ok($$insert into public.items (platform, external_id, url, title, source_id, author_did) values ('news','n2','https://example.test/n','Mixed','10000000-0000-4000-8000-000000000001','did:plc:abc')$$,
  '23514', null, 'a news item cannot carry Bluesky fields');
select throws_ok($$insert into public.items (platform, external_id, url, title, source_id) values ('news','n3','ftp://example.test/n','Bad url','10000000-0000-4000-8000-000000000001')$$,
  '23514', null, 'only http and https urls');

-- reader sees news items
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b2"}', true);
select is((select count(*)::int from public.items), 3, 'any reader reads shared news items');
select throws_ok($$delete from public.items$$, '42501', null, 'reader cannot delete items');
reset role;

select * from finish();
rollback;
