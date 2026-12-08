begin;
select plan(9);
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into public.sources (id, slug, name, homepage_url, domain, paywalled) values
  ('10000000-0000-4000-8000-000000000001', 's', 'S', 'https://s.test', 's.test', false);
insert into public.feeds (id, source_id, kind, url) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'rss', 'https://s.test/rss');
insert into public.items (id, platform, external_id, url, title, source_id) values
  ('30000000-0000-4000-8000-000000000001', 'news', 'g', 'https://s.test/1', 'T', '10000000-0000-4000-8000-000000000001');

select lives_ok($$insert into public.enrichment_queue (item_id, domain) values ('30000000-0000-4000-8000-000000000001', 's.test')$$, 'item is queued for enrichment');
select throws_ok($$insert into public.enrichment_queue (item_id, domain) values ('30000000-0000-4000-8000-000000000001', 's.test')$$, '23505', null, 'one queue row per item and kind');
select throws_ok($$insert into public.enrichment_queue (item_id, domain, attempts) values ('30000000-0000-4000-8000-000000000001', 's.test', -1)$$, null, null, 'attempts cannot be negative');
select throws_ok($$insert into public.worker_runs (service, instance, items_seen) values ('news', 'i', -1)$$, '23514', null, 'worker run counts cannot be negative');
select throws_ok($$insert into public.feed_runs (feed_id, status, http_status) values ('20000000-0000-4000-8000-000000000001', 'success', 42)$$, '23514', null, 'http status must be real');
select lives_ok($$insert into public.feed_runs (feed_id, status, item_count, new_item_count, latency_ms) values ('20000000-0000-4000-8000-000000000001', 'success', 10, 2, 340)$$, 'a feed run is recorded');
set local role authenticated;
select throws_ok($$select * from public.enrichment_queue$$, '42501', null, 'readers cannot read the enrichment queue');
select throws_ok($$select * from public.feed_runs$$, '42501', null, 'readers cannot read feed runs');
reset role;
delete from public.items;
select is((select count(*)::int from public.enrichment_queue), 0, 'queue rows go with their item');

select * from finish();
rollback;
