begin;
select plan(17);
-- Spec 038: outlets show their Bluesky profile picture as a logo. The worker stores it on
-- source_accounts (service role only); readers see it through source_logos(), feed_items and
-- feed_unread_counts(). The local seed holds fake rows; start empty.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'reader@example.test');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled, active) values
  ('10000000-0000-4000-8000-000000000001', 'one', 'Outlet One', 'https://one.test', 'one.test', false, true),
  ('10000000-0000-4000-8000-000000000002', 'two', 'Outlet Two', 'https://two.test', 'two.test', false, true),
  ('10000000-0000-4000-8000-000000000003', 'off', 'Outlet Off', 'https://off.test', 'off.test', false, false);
-- One: the oldest active account has no picture, so the next one with a picture counts; a paused
-- account with a picture is skipped. Two: no picture at all. Off: an inactive source.
insert into public.source_accounts (id, source_id, did, handle, evidence, checked_at, active, avatar_url, created_at) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'did:plc:one1', 'one1.test', 'domain_handle', now(), true, null, now() - interval '3 days'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'did:plc:one2', 'one2.test', 'domain_handle', now(), false, 'https://cdn.bsky.app/paused.jpg', now() - interval '2 days'),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'did:plc:one3', 'one3.test', 'domain_handle', now(), true, 'https://cdn.bsky.app/one.jpg', now() - interval '1 day'),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 'did:plc:one4', 'one4.test', 'domain_handle', now(), true, 'https://cdn.bsky.app/newer.jpg', now()),
  ('20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000002', 'did:plc:two', 'two.test', 'domain_handle', now(), true, null, now()),
  ('20000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000003', 'did:plc:off', 'off.test', 'domain_handle', now(), true, 'https://cdn.bsky.app/off.jpg', now());
insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'named@l.test', 'Named Letter', 'other', 'approved');
insert into public.items (id, platform, external_id, url, title, source_id, published_at) values
  ('30000000-0000-4000-8000-000000000001', 'news', 'n1', 'https://one.test/1', 'One', '10000000-0000-4000-8000-000000000001', now() - interval '1 hour'),
  ('30000000-0000-4000-8000-000000000002', 'news', 'n2', 'https://two.test/1', 'Two', '10000000-0000-4000-8000-000000000002', now() - interval '2 hours');
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-000000000003', 'newsletter', 'm1', 'https://l.test/1', 'Issue', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '3 hours');

-- the column
select has_column('public', 'source_accounts', 'avatar_url', 'source_accounts.avatar_url exists');
select col_is_null('public', 'source_accounts', 'avatar_url', 'avatar_url is nullable');
select throws_ok($$update public.source_accounts set avatar_url = 'http://cdn.bsky.app/a.jpg' where id = '20000000-0000-4000-8000-000000000005'$$,
  '23514', null, 'an http address is refused');
select throws_ok($$update public.source_accounts set avatar_url = 'https://cdn.bsky.app/' || repeat('a', 2040) where id = '20000000-0000-4000-8000-000000000005'$$,
  '23514', null, 'an address over 2,048 characters is refused');
select lives_ok($$update public.source_accounts set avatar_url = null where id = '20000000-0000-4000-8000-000000000005'$$,
  'null is allowed');

-- source_logos()
select results_eq($$select source_id, avatar_url from public.source_logos() order by source_id$$,
  $$values ('10000000-0000-4000-8000-000000000001'::uuid, 'https://cdn.bsky.app/one.jpg'::text)$$,
  'each active source gets its oldest active account''s picture; paused accounts, inactive sources and nulls are skipped');
select is((select prosecdef from pg_proc where proname = 'source_logos'), true, 'source_logos is security definer');

set local role anon;
select throws_ok($$select * from public.source_logos()$$, '42501', null, 'anon cannot read logos');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select lives_ok($$select * from public.source_logos()$$, 'a reader can read logos');
select throws_ok($$select count(*) from public.source_accounts$$, '42501', null, 'readers still cannot read source_accounts');

-- feed_items
select has_column('public', 'feed_items', 'source_avatar_url', 'feed_items.source_avatar_url exists');
select is((select source_avatar_url from public.feed_items where id = '30000000-0000-4000-8000-000000000001'),
  'https://cdn.bsky.app/one.jpg', 'an outlet item carries its logo');
select is((select source_avatar_url from public.feed_items where id = '30000000-0000-4000-8000-000000000002'),
  null, 'an outlet with no picture has no logo');
select is((select source_avatar_url from public.feed_items where id = '30000000-0000-4000-8000-000000000003'),
  null, 'a newsletter item has no logo');

-- feed_unread_counts()
select is((select avatar_url from public.feed_unread_counts() where source_id = '10000000-0000-4000-8000-000000000001'),
  'https://cdn.bsky.app/one.jpg', 'the outlet count carries its logo');
select is((select avatar_url from public.feed_unread_counts() where sender_id = '50000000-0000-4000-8000-000000000001'),
  null, 'a newsletter count has no logo');
select is((select unread from public.feed_unread_counts() where source_id = '10000000-0000-4000-8000-000000000001'),
  1::bigint, 'counts are unchanged');

select * from finish();
rollback;
