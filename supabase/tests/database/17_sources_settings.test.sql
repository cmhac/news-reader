begin;
select plan(55);
-- Spec 024: administrators manage outlets' Bluesky accounts through admin-only functions; each
-- reader can hide outlets from their own feed (spec 062: by not choosing them in reader_sources). The local seed holds fake rows; start empty.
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
select has_table('public', 'reader_sources', 'reader_sources (chosen outlets) exists');
select has_table('public', 'outlet_requests', 'outlet_requests exists');
select has_function('public', 'admin_add_account', 'administrators add accounts in the app (spec 078 replaced the CLI-only rule)');

set local role authenticated;

-- a reader who is not an administrator
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b2"}', true);
select is(public.is_admin(), false, 'a reader is not an administrator');
select throws_ok($$select count(*) from public.admins$$, '42501', null, 'readers cannot read admins');
select throws_ok($$select * from public.admin_accounts()$$, '42501', null, 'readers cannot list accounts');
select throws_ok($$select public.admin_set_account_active('20000000-0000-4000-8000-000000000001', false)$$,
  '42501', null, 'readers cannot pause an account');
select throws_ok($$select public.admin_remove_account('20000000-0000-4000-8000-000000000001')$$,
  '42501', null, 'readers cannot remove an account');
select throws_ok($$select public.admin_update_account_handle('20000000-0000-4000-8000-000000000002', 'two.test', 'domain_handle')$$,
  '42501', null, 'readers cannot change a handle');
select throws_ok($$insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000000b2')$$,
  '42501', null, 'readers cannot make themselves administrators');
select throws_ok($$select count(*) from public.source_accounts$$, '42501', null, 'readers still cannot read source_accounts directly');

-- requesting an outlet (story 7)
select throws_ok($$select public.admin_outlet_requests()$$, '42501', null, 'readers cannot list requests');
select throws_ok($$select public.admin_answer_outlet_requests('four.test', 'added')$$, '42501', null, 'readers cannot answer requests');
select throws_ok($$insert into public.outlet_requests (owner_id, name, website, domain) values ('00000000-0000-4000-8000-0000000000b2', 'X', 'x.test', 'x.test')$$,
  '42501', null, 'readers cannot write requests directly');
select throws_ok($$select public.bare_domain('x.test')$$, '42501', null, 'the domain helper is not exposed');
select isnt(public.request_outlet(' Four Daily ', 'HTTPS://www.Four.test:443/news?x=1', ' please '), null, 'a reader requests an outlet');
select results_eq($$select name, website, domain, note, status from public.outlet_requests$$,
  $$values ('Four Daily'::text, 'HTTPS://www.Four.test:443/news?x=1'::text, 'four.test'::text, 'please'::text, 'waiting'::text)$$,
  'the request is stored trimmed with its bare domain and is waiting');
select throws_ok($$select public.request_outlet('Four again', 'four.test.')$$, '23505', 'you already asked for four.test', 'asking twice for a waiting site is refused');
select throws_ok($$select public.request_outlet('One', 'https://www.one.test/')$$, '23505', 'Outlet One is already in the list', 'a listed outlet is refused by name');
select throws_ok($$select public.request_outlet('', 'five.test')$$, '22023', null, 'a name is required');
select throws_ok($$select public.request_outlet('Five', 'not a site')$$, '22023', null, 'a website is required');
select throws_ok($$select public.request_outlet('Five', 'five.test', repeat('n', 501))$$, '22023', null, 'a long note is refused');
select lives_ok($$select public.request_outlet('Site ' || g, 'site' || g || '.test') from generate_series(1, 9) g$$, 'a reader can have ten waiting');
select throws_ok($$select public.request_outlet('Eleven', 'eleven.test')$$, '54000', null, 'an eleventh waiting request is refused');

-- choosing outlets (spec 062): an outlet the reader did not choose is hidden
select lives_ok($$insert into public.reader_sources (owner_id, source_id) values ('00000000-0000-4000-8000-0000000000b2', '10000000-0000-4000-8000-000000000001')$$,
  'a reader chooses an outlet');
select throws_ok($$insert into public.reader_sources (owner_id, source_id) values ('00000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-000000000001')$$,
  '42501', null, 'a reader cannot choose an outlet for someone else');
select is((select hidden from public.feed_items where id = '30000000-0000-4000-8000-000000000002'), true, 'the entry of an outlet not chosen is marked hidden');
select is((select hidden from public.feed_items where id = '30000000-0000-4000-8000-000000000001'), false, 'the chosen outlet''s entries are not hidden');
select is((select hidden from public.feed_unread_counts() where source_id = '10000000-0000-4000-8000-000000000002'), true, 'counts say the outlet is not in the feed');
select is((select unread::int from public.feed_unread_counts() where source_id = '10000000-0000-4000-8000-000000000002'), 1, 'a hidden outlet still counts its items');
select is((select count(*)::int from public.mark_all_read(now(), null, null)), 0, 'mark all read on the whole feed marks no stories (spec 064)');
select is((select count(*)::int from public.mark_all_read(now(), '10000000-0000-4000-8000-000000000002', null)), 0, 'mark all read for an outlet marks nothing, hidden or not');

-- the administrator
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
insert into public.reader_sources (owner_id, source_id) values ('00000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-000000000002');
select is(public.is_admin(), true, 'the administrator is recognised');
select is((select hidden from public.feed_items where id = '30000000-0000-4000-8000-000000000002'), false, 'choices are per reader');
select is((select count(*)::int from public.admin_accounts()), 2, 'the administrator lists every account');
select results_eq($$select handle, source_name, consecutive_failures, item_count::int from public.admin_accounts() where id = '20000000-0000-4000-8000-000000000001'$$,
  $$values ('one.test'::text, 'Outlet One'::text, 4, 1)$$, 'accounts carry their outlet, health and the outlet''s item count');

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


-- the administrator answers requests
select is((select count(*)::int from public.outlet_requests), 0, 'the administrator does not see readers'' rows directly');
select isnt(public.request_outlet('Four Times', 'four.test'), null, 'the administrator can ask too');
select results_eq($$select owner_email, domain from public.admin_outlet_requests() where domain = 'four.test' order by owner_email$$,
  $$values ('admin@example.test'::text, 'four.test'::text), ('reader@example.test', 'four.test')$$, 'requests list who asked, per site');
select is((select count(*)::int from public.admin_outlet_requests()), 11, 'every waiting request is listed');
select throws_ok($$select public.admin_answer_outlet_requests('four.test', 'waiting')$$, '22023', null, 'the answer must be added or not added');
select is(public.admin_answer_outlet_requests('four.test', 'added'), 2, 'one answer covers everyone who asked for the site');
select is((select count(*)::int from public.admin_outlet_requests() where domain = 'four.test'), 0, 'answered requests leave the list');
select is(public.admin_answer_outlet_requests('site1.test', 'not_added'), 1, 'a request can be declined');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b2"}', true);
select results_eq($$select status, answered_at is not null from public.outlet_requests where domain in ('four.test', 'site1.test') order by domain$$,
  $$values ('added'::text, true), ('not_added', true)$$, 'the reader sees the answers on their own requests');
select isnt(public.request_outlet('Four Daily', 'four.test'), null, 'after an answer the reader may ask again');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);

select * from finish();
rollback;
