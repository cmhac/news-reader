begin;
select plan(15);
-- The local seed holds fake rows; these tests run on an empty database inside the transaction.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@example.test');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled) values
  ('10000000-0000-4000-8000-000000000001', 'followed', 'Followed', 'https://f.test', 'f.test', false),
  ('10000000-0000-4000-8000-000000000002', 'other', 'Other', 'https://o.test', 'o.test', false);
insert into public.feeds (id, source_id, kind, url, next_poll_at) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'rss', 'https://f.test/rss', null),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'rss', 'https://o.test/rss', now() + interval '1 hour');

-- claim loop leases due feeds
select is((select count(*)::int from public.claim_due_feeds(10, interval '5 minutes')), 1, 'only the due feed is claimed');
select is((select count(*)::int from public.claim_due_feeds(10, interval '5 minutes')), 0, 'a leased feed is not claimed twice');
insert into public.bluesky_follows (owner_id, did, handle, selected) values
  ('00000000-0000-4000-8000-0000000000a1', 'did:plc:one', 'one.test', true),
  ('00000000-0000-4000-8000-0000000000a1', 'did:plc:two', 'two.test', false);
select is((select count(*)::int from public.claim_due_bluesky_follows(10, interval '5 minutes')), 1, 'only selected follows are claimed');
select is((select count(*)::int from public.claim_due_bluesky_follows(10, interval '5 minutes')), 0, 'and not twice');
set local role authenticated;
select throws_ok($$select * from public.claim_due_feeds(1, interval '1 minute')$$, '42501', null, 'readers cannot claim feeds');
reset role;

-- feed view
insert into public.items (id, platform, external_id, url, title, source_id, published_at) values
  ('30000000-0000-4000-8000-000000000001', 'news', 'f1', 'https://f.test/1', 'Followed 1', '10000000-0000-4000-8000-000000000001', now() - interval '2 hours'),
  ('30000000-0000-4000-8000-000000000002', 'news', 'o1', 'https://o.test/1', 'Other 1', '10000000-0000-4000-8000-000000000002', now() - interval '1 hour');
insert into public.items (id, platform, external_id, url, title, author_did, author_handle, post_kind, published_at) values
  ('30000000-0000-4000-8000-000000000003', 'bluesky', 'at://one/1', 'https://bsky.app/1', 'Post one', 'did:plc:one', 'one.test', 'original', now() - interval '30 minutes'),
  ('30000000-0000-4000-8000-000000000004', 'bluesky', 'at://two/1', 'https://bsky.app/2', 'Post two', 'did:plc:two', 'two.test', 'original', now() - interval '20 minutes');
insert into public.newsletter_senders (id, owner_id, address, detected_as, status) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'ok@l.test', 'other', 'approved');
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-000000000005', 'newsletter', 'm1', 'https://l.test/1', 'Issue', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '10 minutes');
insert into public.reader_sources (owner_id, source_id) values ('00000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-000000000001');
insert into public.reader_item_state (owner_id, item_id) values ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000001');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select results_eq($$select item->>'title' from public.feed_items order by feed_time desc, id desc$$,
  $$values ('Issue'), ('Post one'), ('Followed 1')$$, 'feed has followed outlets, own mail and selected posts, newest first');
select is((select is_read from public.feed_items where id = '30000000-0000-4000-8000-000000000001'), true, 'read state is joined');
select is((select is_read from public.feed_items where id = '30000000-0000-4000-8000-000000000003'), false, 'unread is false');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b2"}', true);
select is((select count(*)::int from public.feed_items), 0, 'a reader with no selections sees an empty feed');
reset role;
set local role anon;
select throws_ok($$select * from public.feed_items$$, '42501', null, 'anon cannot read the feed');
reset role;

select ok((select coalesce(reloptions @> array['security_invoker=true'], false) from pg_class where oid = 'public.feed_items'::regclass), 'feed_items runs with the caller''s rights');

-- pipeline errors
select is((select occurrences from public.record_pipeline_error(repeat('a', 64), 'news', 'ValueError', 'worker.py:10', 'bad', 'tb')), 1, 'first error is recorded');
select is((select occurrences from public.record_pipeline_error(repeat('a', 64), 'news', 'ValueError', 'worker.py:10', 'bad', 'tb')), 2, 'same fingerprint counts up');
update public.pipeline_errors set triage_status = 'fixed';
select is((select triage_status::text from public.record_pipeline_error(repeat('a', 64), 'news', 'ValueError', 'worker.py:10', 'bad', 'tb')), 'reopened', 'a fixed error that returns is reopened');
set local role authenticated;
select throws_ok($$select * from public.pipeline_errors$$, '42501', null, 'readers cannot read pipeline errors');
reset role;

select * from finish();
rollback;
