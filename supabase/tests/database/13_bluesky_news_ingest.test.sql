-- Spec 018: source accounts, item posts, account runs, short links, pending posts,
-- ingest_news_posts, refresh_post_counts and the feed-time rule for items without a publish time.
begin;
select plan(51);
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.test');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled) values
  ('10000000-0000-4000-8000-000000000001', 's1', 'S1', 'https://s1.test', 's1.test', false),
  ('10000000-0000-4000-8000-000000000002', 's2', 'S2', 'https://s2.test', 's2.test', false);
insert into public.newsletter_senders (id, owner_id, address, detected_as, status) values
  ('50000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a1', 'n@l.test', 'other', 'approved');

-- source_accounts ---------------------------------------------------------------------------
select lives_ok($$insert into public.source_accounts (id, source_id, did, handle, evidence, checked_at) values
  ('60000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'did:plc:one', 's1.test', 'domain_handle', now()),
  ('60000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'did:plc:two', 'opinion.s1.test', 'bluesky_verified', now()),
  ('60000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'did:plc:three', 's2.bsky.social', 'unverified', now())$$,
  'accounts are stored, several per source');
select results_eq($$select active, consecutive_failures, failure_reported, read_through is null from public.source_accounts where did = 'did:plc:one'$$,
  $$values (true, 0, false, true)$$, 'an account starts active, healthy and unread');
select throws_ok($$insert into public.source_accounts (source_id, did, handle, evidence, checked_at) values
  ('10000000-0000-4000-8000-000000000002', 'did:plc:one', 'other.test', 'unverified', now())$$, '23505', null, 'an account belongs to one source');
select throws_ok($$insert into public.source_accounts (source_id, did, handle, evidence, checked_at) values
  ('10000000-0000-4000-8000-000000000002', 'plc:nope', 'x.test', 'unverified', now())$$, '23514', null, 'the identifier must be a DID');
select throws_ok($$insert into public.source_accounts (source_id, did, handle, evidence, checked_at) values
  ('10000000-0000-4000-8000-000000000002', 'did:plc:x', 'X.Test', 'unverified', now())$$, '23514', null, 'handles are stored lower-case');
select throws_ok($$insert into public.source_accounts (source_id, did, handle, evidence, checked_at) values
  ('10000000-0000-4000-8000-000000000002', 'did:plc:x', 'x.test', 'guessed', now())$$, '23514', null, 'evidence is one of three values');
select throws_ok($$update public.source_accounts set consecutive_failures = -1 where did = 'did:plc:one'$$, '23514', null, 'failures cannot be negative');

-- feed time ---------------------------------------------------------------------------------
insert into public.items (platform, external_id, url, title, source_id, first_seen_at, feed_time) values
  ('news', 'ft-kept', 'https://s2.test/ft1', 'T', '10000000-0000-4000-8000-000000000002', '2026-12-09T12:00:00Z', '2026-12-09T11:50:00Z'),
  ('news', 'ft-capped', 'https://s2.test/ft2', 'T', '10000000-0000-4000-8000-000000000002', '2026-12-09T12:00:00Z', '2026-12-09T13:00:00Z');
insert into public.items (platform, external_id, url, title, source_id, first_seen_at) values
  ('news', 'ft-none', 'https://s2.test/ft3', 'T', '10000000-0000-4000-8000-000000000002', '2026-12-09T12:00:00Z');
insert into public.items (platform, external_id, url, title, source_id, first_seen_at, feed_time, published_at) values
  ('news', 'ft-pub', 'https://s2.test/ft4', 'T', '10000000-0000-4000-8000-000000000002', '2026-12-09T12:00:00Z', '2026-12-09T11:59:00Z', '2026-12-09T10:00:00Z');
insert into public.items (platform, external_id, url, title, owner_id, sender_id, first_seen_at, feed_time, published_at) values
  ('newsletter', 'm1', 'https://l.test/1', 'Issue', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-0000000000a1', '2026-12-09T12:00:00Z', '2026-12-09T09:00:00Z', '2026-12-09T09:00:00Z');
select is((select feed_time from public.items where external_id = 'ft-kept'), '2026-12-09T11:50:00Z'::timestamptz, 'a supplied feed time is kept when there is no publish time');
select is((select feed_time from public.items where external_id = 'ft-capped'), '2026-12-09T12:00:00Z'::timestamptz, 'feed time is never later than first seen');
select is((select feed_time from public.items where external_id = 'ft-none'), '2026-12-09T12:00:00Z'::timestamptz, 'with neither, feed time is first seen');
select is((select feed_time from public.items where external_id = 'ft-pub'), '2026-12-09T10:00:00Z'::timestamptz, 'a publish time still wins');
select is((select feed_time from public.items where external_id = 'm1'), '2026-12-09T09:00:00Z'::timestamptz, 'newsletter items are unchanged');
delete from public.items;

set local role service_role;

-- ingest_news_posts -------------------------------------------------------------------------
select results_eq($$select post_uri, item_created, item_updated, post_created from public.ingest_news_posts('[
  {"source_id":"10000000-0000-4000-8000-000000000001","account_id":"60000000-0000-4000-8000-000000000001","author_did":"did:plc:one",
   "url":"https://s1.test/a","title":"First headline","description":"Sub","image_url":"https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:one/c1",
   "uri":"at://did:plc:one/app.bsky.feed.post/p1","posted_at":"2026-12-09T10:00:00Z","text":"post one",
   "like_count":5,"repost_count":2,"reply_count":1,"quote_count":0,"counts_read_at":"2026-12-09T10:05:00Z"}
]'::jsonb)$$, $$values ('at://did:plc:one/app.bsky.feed.post/p1', true, false, true)$$, 'a new story makes an item and a post');
select results_eq($$select platform::text, external_id, url::text, title, description, image_url::text, published_at is null, feed_time, first_seen_at >= feed_time
  from public.items$$,
  $$values ('news', 'https://s1.test/a', 'https://s1.test/a', 'First headline', 'Sub', 'https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:one/c1', true, '2026-12-09T10:00:00Z'::timestamptz, true)$$,
  'the item holds the card, no publish time, and the post time as feed time');
select results_eq($$select author_did::text, text, like_count, repost_count, reply_count, quote_count, counts_read_at from public.item_posts$$,
  $$values ('did:plc:one', 'post one', 5, 2, 1, 0, '2026-12-09T10:05:00Z'::timestamptz)$$, 'the post holds its text and counts');

select results_eq($$select item_created, item_updated, post_created from public.ingest_news_posts('[
  {"source_id":"10000000-0000-4000-8000-000000000001","account_id":"60000000-0000-4000-8000-000000000001","author_did":"did:plc:one",
   "url":"https://s1.test/a","title":"First headline","description":"Sub","image_url":"https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:one/c1",
   "uri":"at://did:plc:one/app.bsky.feed.post/p1","posted_at":"2026-12-09T10:00:00Z","text":"post one","counts_read_at":"2026-12-09T10:05:00Z"}
]'::jsonb)$$, $$values (false, false, false)$$, 'the same post again changes nothing');
select is((select count(*)::int from public.items), 1, 'still one item');
select is((select count(*)::int from public.item_posts), 1, 'still one post');

select results_eq($$select item_created, item_updated, post_created from public.ingest_news_posts('[
  {"source_id":"10000000-0000-4000-8000-000000000001","account_id":"60000000-0000-4000-8000-000000000002","author_did":"did:plc:two",
   "url":"https://s1.test/a","title":"Second headline","description":null,"image_url":null,
   "uri":"at://did:plc:two/app.bsky.feed.post/p2","posted_at":"2026-12-09T11:00:00Z","text":"","counts_read_at":"2026-12-09T11:05:00Z"}
]'::jsonb)$$, $$values (false, true, true)$$, 'a later post by a second account updates the item and adds a post');
select results_eq($$select title, description, image_url::text, feed_time from public.items$$,
  $$values ('Second headline', 'Sub', 'https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:one/c1', '2026-12-09T10:00:00Z'::timestamptz)$$,
  'the newest headline wins, empty values keep the old ones, feed time stays');
select is((select count(*)::int from public.item_posts where like_count = 0), 1, 'counts default to zero when not given');

select results_eq($$select item_created, item_updated, post_created from public.ingest_news_posts('[
  {"source_id":"10000000-0000-4000-8000-000000000001","account_id":"60000000-0000-4000-8000-000000000001","author_did":"did:plc:one",
   "url":"https://s1.test/a","title":"Older headline","description":"Older sub","image_url":null,
   "uri":"at://did:plc:one/app.bsky.feed.post/p0","posted_at":"2026-12-09T09:00:00Z","text":"earlier","counts_read_at":"2026-12-09T11:05:00Z"}
]'::jsonb)$$, $$values (false, false, true)$$, 'an earlier post arriving late is recorded but does not change the card');
select results_eq($$select title, feed_time from public.items$$, $$values ('Second headline', '2026-12-09T10:00:00Z'::timestamptz)$$,
  'and the feed time never moves');
select is((select count(*)::int from public.item_posts), 3, 'three posts on one item');

select results_eq($$select item_created, post_created from public.ingest_news_posts('[
  {"source_id":"10000000-0000-4000-8000-000000000002","account_id":"60000000-0000-4000-8000-000000000003","author_did":"did:plc:three",
   "url":"https://s1.test/a","title":"Same link, other source","uri":"at://did:plc:three/app.bsky.feed.post/p3","posted_at":"2026-12-09T11:30:00Z","text":"x","counts_read_at":"2026-12-09T11:35:00Z"}
]'::jsonb)$$, $$values (true, true)$$, 'the same link under another source is its own item');

select results_eq($$select post_uri, item_created, item_updated, post_created from public.ingest_news_posts('[
  {"source_id":"10000000-0000-4000-8000-000000000001","account_id":"60000000-0000-4000-8000-000000000001","author_did":"did:plc:one",
   "url":"https://s1.test/b","title":"B later","uri":"at://did:plc:one/app.bsky.feed.post/b2","posted_at":"2026-12-09T12:10:00Z","text":"x","counts_read_at":"2026-12-09T12:15:00Z"},
  {"source_id":"10000000-0000-4000-8000-000000000001","account_id":"60000000-0000-4000-8000-000000000001","author_did":"did:plc:one",
   "url":"https://s1.test/b","title":"B first","uri":"at://did:plc:one/app.bsky.feed.post/b1","posted_at":"2026-12-09T12:00:00Z","text":"x","counts_read_at":"2026-12-09T12:15:00Z"}
]'::jsonb)$$, $$values ('at://did:plc:one/app.bsky.feed.post/b1', true, false, true), ('at://did:plc:one/app.bsky.feed.post/b2', false, true, true)$$,
  'two posts of one story in one batch are handled in post order');
select results_eq($$select title, feed_time from public.items where external_id = 'https://s1.test/b'$$,
  $$values ('B later', '2026-12-09T12:00:00Z'::timestamptz)$$, 'feed time is the first post, headline the newest');

select public.ingest_news_posts('[
  {"source_id":"10000000-0000-4000-8000-000000000001","account_id":"60000000-0000-4000-8000-000000000001","author_did":"did:plc:one",
   "url":"https://s1.test/future","title":"F","uri":"at://did:plc:one/app.bsky.feed.post/f1","posted_at":"2999-01-01T00:00:00Z","text":"x","counts_read_at":"2026-12-09T12:15:00Z"}
]'::jsonb);
select results_eq($$select feed_time <= now(), feed_time = first_seen_at from public.items where external_id = 'https://s1.test/future'$$,
  $$values (true, true)$$, 'a post time in the future is capped at now');

select throws_ok($$select * from public.ingest_news_posts('[
  {"source_id":"10000000-0000-4000-8000-000000000001","account_id":"60000000-0000-4000-8000-000000000001","author_did":"did:plc:one",
   "url":"https://s1.test/bad","title":"","uri":"at://did:plc:one/app.bsky.feed.post/bad","posted_at":"2026-12-09T12:00:00Z","text":"x","counts_read_at":"2026-12-09T12:15:00Z"}
]'::jsonb)$$, '23514', null, 'a row that breaks a rule fails the call');
select is((select count(*)::int from public.ingest_news_posts('[]'::jsonb)), 0, 'an empty batch returns nothing');
select is((select count(*)::int from public.ingest_news_posts(null)), 0, 'a null batch returns nothing');

-- item_posts rules --------------------------------------------------------------------------
select throws_ok($$insert into public.item_posts (item_id, author_did, uri, posted_at, text, counts_read_at)
  select id, 'did:plc:one', 'https://bsky.app/profile/x/post/y', now(), '', now() from public.items limit 1$$, '23514', null, 'a post address is an at:// post address');
select throws_ok($$update public.item_posts set like_count = -1$$, '23514', null, 'counts cannot be negative');

-- refresh_post_counts -----------------------------------------------------------------------
select is((select public.refresh_post_counts('[
  {"uri":"at://did:plc:one/app.bsky.feed.post/p1","like_count":50,"repost_count":14,"reply_count":3,"quote_count":2,"counts_read_at":"2026-12-09T13:00:00Z"},
  {"uri":"at://did:plc:two/app.bsky.feed.post/p2","counts_read_at":"2026-12-09T13:00:00Z"},
  {"uri":"at://did:plc:gone/app.bsky.feed.post/nope","like_count":1,"counts_read_at":"2026-12-09T13:00:00Z"}
]'::jsonb)), 2, 'two known posts are refreshed, the unknown one is ignored');
select results_eq($$select like_count, repost_count, reply_count, quote_count, counts_read_at from public.item_posts where uri = 'at://did:plc:one/app.bsky.feed.post/p1'$$,
  $$values (50, 14, 3, 2, '2026-12-09T13:00:00Z'::timestamptz)$$, 'counts and read time are replaced');
select results_eq($$select like_count, counts_read_at from public.item_posts where uri = 'at://did:plc:two/app.bsky.feed.post/p2'$$,
  $$values (0, '2026-12-09T13:00:00Z'::timestamptz)$$, 'a post without counts keeps them and gets the read time');
select results_eq($$select title, feed_time from public.items where external_id = 'https://s1.test/a' and source_id = '10000000-0000-4000-8000-000000000001'$$,
  $$values ('Second headline', '2026-12-09T10:00:00Z'::timestamptz)$$, 'a refresh never touches the item');

-- account_runs, short_links, pending_posts --------------------------------------------------
select lives_ok($$insert into public.account_runs (account_id, started_at, finished_at, status, posts_seen, items_created, skipped)
  values ('60000000-0000-4000-8000-000000000001', now(), now(), 'ok', 4, 2, '{"repost":1,"no_link_card":1}')$$, 'an account run is recorded');
select throws_ok($$insert into public.account_runs (account_id, started_at, finished_at, status) values ('60000000-0000-4000-8000-000000000001', now(), now(), 'success')$$, '23514', null, 'status is one of three values');
select throws_ok($$insert into public.account_runs (account_id, started_at, finished_at, status, http_status) values ('60000000-0000-4000-8000-000000000001', now(), now(), 'error', 42)$$, '23514', null, 'http status must be real');
select throws_ok($$insert into public.account_runs (account_id, started_at, finished_at, status, skipped) values ('60000000-0000-4000-8000-000000000001', now(), now(), 'ok', '[1]')$$, '23514', null, 'skip counts are an object');
select lives_ok($$insert into public.short_links (url, resolved_url) values ('https://sho.rt/a', 'https://s1.test/a?x=1')$$, 'a short link is cached');
select throws_ok($$insert into public.short_links (url, resolved_url) values ('https://sho.rt/a', 'https://s1.test/other')$$, '23505', null, 'one row per short link');
select lives_ok($$insert into public.pending_posts (uri, account_id, short_url) values ('at://did:plc:one/app.bsky.feed.post/w1', '60000000-0000-4000-8000-000000000001', 'https://sho.rt/w')$$, 'a pending post is remembered');
select throws_ok($$insert into public.pending_posts (uri, account_id, short_url, attempts) values ('at://did:plc:one/app.bsky.feed.post/w2', '60000000-0000-4000-8000-000000000001', 'https://sho.rt/w', 0)$$, '23514', null, 'attempts start at one');

-- access ------------------------------------------------------------------------------------
set local role authenticated;
select throws_ok($$select * from public.source_accounts$$, '42501', null, 'readers cannot read source accounts');
select throws_ok($$select * from public.item_posts$$, '42501', null, 'readers cannot read item posts');
select throws_ok($$select public.refresh_post_counts('[]'::jsonb)$$, '42501', null, 'readers cannot call the ingest functions');
reset role;

-- removing an account or a post keeps the item ------------------------------------------------
delete from public.source_accounts where did = 'did:plc:two';
select results_eq($$select account_id is null, author_did::text from public.item_posts where uri = 'at://did:plc:two/app.bsky.feed.post/p2'$$,
  $$values (true, 'did:plc:two')$$, 'removing an account keeps its posts and who wrote them');
delete from public.item_posts where uri like 'at://did:plc:one/app.bsky.feed.post/p%';
select is((select count(*)::int from public.items where external_id = 'https://s1.test/a' and source_id = '10000000-0000-4000-8000-000000000001'), 1, 'removing posts keeps the item');
delete from public.sources where slug = 's1';
select is((select count(*)::int from public.source_accounts where source_id = '10000000-0000-4000-8000-000000000001')
  + (select count(*)::int from public.pending_posts) + (select count(*)::int from public.account_runs), 0, 'removing a source removes its accounts, pending posts and runs');

select * from finish();
rollback;
