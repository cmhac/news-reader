begin;
select plan(40);
-- Spec 024: administrators manage outlets' Bluesky accounts through admin-only functions; each
-- reader can hide outlets from their own feed. The local seed holds fake rows; start empty.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'reader@example.test');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000000a1');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled, active) values
  ('10000000-0000-4000-8000-000000000001', 'one', 'Outlet One', 'https://one.test', 'one.test', false, true),
  ('10000000-0000-4000-8000-000000000002', 'two', 'Outlet Two', 'https://two.test', 'two.test', true, true);
insert into public.source_accounts (id, source_id, did, handle, evidence, checked_at, consecutive_failures, handle_mismatch_since) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'did:plc:one', 'one.test', 'domain_handle', now(), 4, null),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'did:plc:two', 'two.bsky.social', 'bluesky_verified', now(), 0, now() - interval '1 hour');
insert into public.items (id, platform, external_id, url, title, source_id, published_at) values
  ('30000000-0000-4000-8000-000000000001', 'news', 'n1', 'https://one.test/1', 'One', '10000000-0000-4000-8000-000000000001', now() - interval '2 hours'),
  ('30000000-0000-4000-8000-000000000002', 'news', 'n2', 'https://two.test/1', 'Two', '10000000-0000-4000-8000-000000000002', now() - interval '1 hour');
insert into public.item_posts (item_id, account_id, author_did, uri, posted_at, text, counts_read_at) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'did:plc:one',
   'at://did:plc:one/app.bsky.feed.post/abc', now() - interval '2 hours', 'post', now());

-- tables
select has_table('public', 'admins', 'admins exists');
select has_table('public', 'reader_hidden_sources', 'reader_hidden_sources exists');

set local role authenticated;

-- a reader who is not an administrator
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b2"}', true);
select is(public.is_admin(), false, 'a reader is not an administrator');
select throws_ok($$select count(*) from public.admins$$, '42501', null, 'readers cannot read admins');
select throws_ok($$select * from public.admin_accounts()$$, '42501', null, 'readers cannot list accounts');
select throws_ok($$select public.admin_add_account('10000000-0000-4000-8000-000000000001', null, 'did:plc:x', 'x.one.test', 'domain_handle')$$,
  '42501', null, 'readers cannot add an account');
select throws_ok($$select public.admin_set_account_active('20000000-0000-4000-8000-000000000001', false)$$,
  '42501', null, 'readers cannot pause an account');
select throws_ok($$select public.admin_remove_account('20000000-0000-4000-8000-000000000001')$$,
  '42501', null, 'readers cannot remove an account');
select throws_ok($$select public.admin_update_account_handle('20000000-0000-4000-8000-000000000002', 'two.test', 'domain_handle')$$,
  '42501', null, 'readers cannot change a handle');
select throws_ok($$insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000000b2')$$,
  '42501', null, 'readers cannot make themselves administrators');
select throws_ok($$select count(*) from public.source_accounts$$, '42501', null, 'readers still cannot read source_accounts directly');

-- hiding an outlet
select lives_ok($$insert into public.reader_hidden_sources (owner_id, source_id) values ('00000000-0000-4000-8000-0000000000b2', '10000000-0000-4000-8000-000000000002')$$,
  'a reader hides an outlet');
select throws_ok($$insert into public.reader_hidden_sources (owner_id, source_id) values ('00000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-000000000001')$$,
  '42501', null, 'a reader cannot hide an outlet for someone else');
select is((select hidden from public.feed_items where id = '30000000-0000-4000-8000-000000000002'), true, 'the hidden outlet''s entry is marked hidden');
select is((select hidden from public.feed_items where id = '30000000-0000-4000-8000-000000000001'), false, 'other entries are not hidden');
select is((select hidden from public.feed_unread_counts() where source_id = '10000000-0000-4000-8000-000000000002'), true, 'counts say the outlet is hidden');
select is((select unread::int from public.feed_unread_counts() where source_id = '10000000-0000-4000-8000-000000000002'), 1, 'a hidden outlet still counts its items');
select results_eq($$select m::text from public.mark_all_read(now(), null, null) as m$$,
  $$values ('30000000-0000-4000-8000-000000000001')$$, 'mark all read on the whole feed skips hidden outlets');
select results_eq($$select m::text from public.mark_all_read(now(), '10000000-0000-4000-8000-000000000002', null) as m$$,
  $$values ('30000000-0000-4000-8000-000000000002')$$, 'mark all read for the hidden outlet itself still works');

-- the administrator
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select is(public.is_admin(), true, 'the administrator is recognised');
select is((select hidden from public.feed_items where id = '30000000-0000-4000-8000-000000000002'), false, 'hiding is per reader');
select is((select count(*)::int from public.admin_accounts()), 2, 'the administrator lists every account');
select results_eq($$select handle, source_name, consecutive_failures, item_count::int from public.admin_accounts() where id = '20000000-0000-4000-8000-000000000001'$$,
  $$values ('one.test'::text, 'Outlet One'::text, 4, 1)$$, 'accounts carry their outlet, health and the outlet''s item count');

select isnt(public.admin_add_account('10000000-0000-4000-8000-000000000001', null, 'did:plc:news', 'news.one.test', 'domain_handle'), null,
  'an account on the outlet''s domain is added');
reset role;
select is((select active from public.source_accounts where did = 'did:plc:news'), true, 'a new account is active');
set local role authenticated;
select throws_ok($$select public.admin_add_account('10000000-0000-4000-8000-000000000001', null, 'did:plc:off', 'someone.bsky.social', 'domain_handle')$$,
  '22023', null, 'domain proof off the outlet''s domain is refused');
select throws_ok($$select public.admin_add_account('10000000-0000-4000-8000-000000000002', null, 'did:plc:one', 'one.test', 'domain_handle')$$,
  '23505', null, 'an account already listed is refused');
select throws_ok($$select public.admin_add_account(null, null, 'did:plc:y', 'y.test', 'domain_handle')$$,
  '22023', null, 'an outlet or a new outlet is required');

select isnt(public.admin_add_account(null,
  '{"name": "One", "domain": "three.test", "homepage_url": "https://three.test/", "paywalled": true}'::jsonb,
  'did:plc:three', 'three.test', 'domain_handle'), null, 'a new outlet is created with its account');
reset role;
select results_eq($$select slug, paywalled, active from public.sources where domain = 'three.test'$$,
  $$values ('one-2'::text, true, true)$$, 'the new outlet gets a free slug from its name');
set local role authenticated;
select throws_ok($$select public.admin_add_account(null,
  '{"name": "Four", "domain": "four.test", "homepage_url": "https://four.test/", "paywalled": false}'::jsonb,
  'did:plc:three', 'four.test', 'domain_handle')$$, '23505', null, 'a duplicate account refuses the new outlet too');
reset role;
select is((select count(*)::int from public.sources where domain = 'four.test'), 0, 'nothing is left behind when the add fails');
set local role authenticated;

select lives_ok($$select public.admin_set_account_active('20000000-0000-4000-8000-000000000001', false)$$, 'the administrator pauses an account');
reset role;
select is((select active from public.source_accounts where id = '20000000-0000-4000-8000-000000000001'), false, 'it is paused');
set local role authenticated;
select throws_ok($$select public.admin_set_account_active(gen_random_uuid(), true)$$, 'P0002', null, 'an unknown account is reported');

select lives_ok($$select public.admin_update_account_handle('20000000-0000-4000-8000-000000000002', 'two.test', 'domain_handle')$$,
  'the administrator stores a checked handle');
reset role;
select results_eq($$select handle, evidence::text, handle_mismatch_since is null from public.source_accounts where id = '20000000-0000-4000-8000-000000000002'$$,
  $$values ('two.test'::text, 'domain_handle'::text, true)$$, 'the handle and proof are stored and the mismatch is cleared');
set local role authenticated;

select lives_ok($$select public.admin_remove_account('20000000-0000-4000-8000-000000000001')$$, 'the administrator removes an account');
reset role;
select is((select count(*)::int from public.items where source_id = '10000000-0000-4000-8000-000000000001'), 1, 'its items stay');
set local role authenticated;
reset role;
select is((select count(*)::int from public.item_posts where uri = 'at://did:plc:one/app.bsky.feed.post/abc' and account_id is null), 1,
  'its posts stay, no longer linked to the account');
set local role authenticated;

select * from finish();
rollback;
