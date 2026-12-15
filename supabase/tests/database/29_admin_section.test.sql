begin;
select plan(85);
-- Spec 078: the admin section (owner, outlets, runs, users, suspension).
delete from public.items;
delete from public.sources;
delete from public.worker_runs;
delete from public.pipeline_errors;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email, created_at) values
  ('78000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'owner@example.test', now() - interval '9 days'),
  ('78000000-0000-4000-8000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@example.test', now() - interval '8 days'),
  ('78000000-0000-4000-8000-0000000000a3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'reader@example.test', now() - interval '7 days'),
  ('78000000-0000-4000-8000-0000000000a4', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'Leaving@Example.test', now() - interval '6 days');
insert into public.admins (user_id, created_at, is_owner) values
  ('78000000-0000-4000-8000-0000000000a1', now() - interval '9 days', true),
  ('78000000-0000-4000-8000-0000000000a2', now() - interval '8 days', false);
insert into auth.sessions (id, user_id) values
  ('78000000-0000-4000-8000-0000000000e3', '78000000-0000-4000-8000-0000000000a3');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled, active) values
  ('78100000-0000-4000-8000-000000000001', 'one', 'Outlet One', 'https://one.test', 'one.test', false, true),
  ('78100000-0000-4000-8000-000000000002', 'two', 'Outlet Two', 'https://two.test', 'two.test', true, false);
insert into public.source_accounts (id, source_id, did, handle, evidence, checked_at) values
  ('78200000-0000-4000-8000-000000000001', '78100000-0000-4000-8000-000000000001', 'did:plc:one', 'one.test', 'domain_handle', now());
insert into public.items (id, platform, external_id, url, title, source_id, published_at) values
  ('78300000-0000-4000-8000-000000000001', 'news', 'n1', 'https://one.test/1', 'One', '78100000-0000-4000-8000-000000000001', now());
insert into public.reader_sources (owner_id, source_id) values
  ('78000000-0000-4000-8000-0000000000a3', '78100000-0000-4000-8000-000000000001'),
  ('78000000-0000-4000-8000-0000000000a4', '78100000-0000-4000-8000-000000000001'),
  ('78000000-0000-4000-8000-0000000000a3', '78100000-0000-4000-8000-000000000002');
insert into public.gmail_accounts (owner_id, email) values ('78000000-0000-4000-8000-0000000000a4', 'leaving@example.test');
insert into public.outlet_requests (owner_id, name, website, domain) values
  ('78000000-0000-4000-8000-0000000000a4', 'Three', 'https://three.test', 'three.test');
insert into public.worker_runs (id, service, instance, started_at, finished_at, status, items_seen, items_written) values
  ('78400000-0000-4000-8000-000000000001', 'news', 'cron', now() - interval '20 minutes', now() - interval '19 minutes', 'success', 5, 2),
  ('78400000-0000-4000-8000-000000000002', 'news', 'cron', now() - interval '10 minutes', now() - interval '9 minutes', 'error', 3, 0);
insert into public.account_runs (account_id, worker_run_id, started_at, finished_at, status, posts_seen, posts_recorded, skipped, error_message) values
  ('78200000-0000-4000-8000-000000000001', '78400000-0000-4000-8000-000000000002', now() - interval '10 minutes', now() - interval '9 minutes', 'error', 3, 1, '{"no_card": 2}', 'timed out');
insert into public.pipeline_errors (id, fingerprint, service, error_type, top_frame, message, traceback, last_seen_at) values
  ('78500000-0000-4000-8000-000000000001', repeat('a', 64), 'news', 'TimeoutError', 'ingest.py:10', 'timed out', 'Traceback...', now() - interval '1 hour'),
  ('78500000-0000-4000-8000-000000000002', repeat('b', 64), 'gmail', 'KeyError', 'gmail.py:4', 'missing', 'Traceback 2', now());

-- schema
select has_column('public', 'admins', 'is_owner', 'admins has is_owner');
select has_table('public', 'suspensions', 'suspensions exists');
select is((select relrowsecurity from pg_class where oid = 'public.suspensions'::regclass), true, 'suspensions has row-level security');
select throws_ok($$insert into public.admins (user_id, is_owner) values ('78000000-0000-4000-8000-0000000000a3', true)$$,
  '23505', null, 'there can be only one owner');
select ok((select setting from pg_db_role_setting s join pg_roles r on r.oid = s.setrole, unnest(s.setconfig) setting
  where r.rolname = 'authenticator' and setting like 'pgrst.db_pre_request=%') = 'pgrst.db_pre_request=public.check_request',
  'the pre-request check is registered for the Data API');

-- nobody but administrators
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$select * from public.admin_sources()$$, '42501', null, 'anon cannot list outlets');
select throws_ok($$select * from public.admin_users()$$, '42501', null, 'anon cannot list users');
select lives_ok($$select public.check_request()$$, 'anon requests pass the suspension check');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"78000000-0000-4000-8000-0000000000a3","role":"authenticated"}', true);
select results_eq($$select * from public.admin_me()$$, $$values (false, false)$$, 'a reader is neither admin nor owner');
select throws_ok($$select * from public.admin_sources()$$, '42501', null, 'a reader cannot list outlets');
select throws_ok($$select public.admin_save_source(null, 'x', 'X', 'https://x.test', 'x.test', false)$$, '42501', null, 'a reader cannot add outlets');
select throws_ok($$select public.admin_set_source_active('78100000-0000-4000-8000-000000000001', false)$$, '42501', null, 'a reader cannot pause outlets');
select throws_ok($$select public.admin_remove_source('78100000-0000-4000-8000-000000000001', 'Outlet One')$$, '42501', null, 'a reader cannot remove outlets');
select throws_ok($$select public.admin_add_account('78100000-0000-4000-8000-000000000001', 'did:plc:x', 'x.one.test', 'domain_handle')$$, '42501', null, 'a reader cannot add accounts');
select throws_ok($$select * from public.admin_runs()$$, '42501', null, 'a reader cannot list runs');
select throws_ok($$select * from public.admin_run_accounts('78400000-0000-4000-8000-000000000002')$$, '42501', null, 'a reader cannot read a run');
select throws_ok($$select * from public.admin_pipeline_errors()$$, '42501', null, 'a reader cannot list errors');
select throws_ok($$select * from public.admin_pipeline_error('78500000-0000-4000-8000-000000000001')$$, '42501', null, 'a reader cannot read an error');
select throws_ok($$select * from public.admin_users()$$, '42501', null, 'a reader cannot list users');
select throws_ok($$select public.admin_set_admin('78000000-0000-4000-8000-0000000000a3', true)$$, '42501', null, 'a reader cannot make themselves admin');
select throws_ok($$select public.admin_suspend_user('78000000-0000-4000-8000-0000000000a4')$$, '42501', null, 'a reader cannot suspend');
select throws_ok($$select public.admin_unsuspend_user('78000000-0000-4000-8000-0000000000a4')$$, '42501', null, 'a reader cannot unsuspend');
select throws_ok($$select public.admin_delete_user('78000000-0000-4000-8000-0000000000a4', 'leaving@example.test')$$, '42501', null, 'a reader cannot delete');
select throws_ok($$select * from public.suspensions$$, '42501', null, 'a reader cannot read suspensions');
select throws_ok($$select public.require_owner()$$, '42501', null, 'require_owner is not callable through the API');

-- outlets, as an administrator who is not the owner
select set_config('request.jwt.claims', '{"sub":"78000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
select results_eq($$select * from public.admin_me()$$, $$values (true, false)$$, 'an admin is not the owner');
select results_eq($$select slug, active, item_count, account_count, active_account_count from public.admin_sources()$$,
  $$values ('one'::text, true, 1::bigint, 1::bigint, 1::bigint), ('two'::text, false, 0::bigint, 0::bigint, 0::bigint)$$,
  'every outlet is listed, paused ones too, with counts');
select isnt(public.admin_save_source(null, 'three', ' Outlet Three ', 'https://three.test/', 'https://www.Three.test/news', false), null, 'an admin adds an outlet');
select results_eq($$select name, domain, paywalled from public.sources where slug = 'three'$$,
  $$values ('Outlet Three'::text, 'three.test'::text, false)$$, 'name is trimmed and the domain made bare');
select throws_ok($$select public.admin_save_source(null, 'three', 'Again', 'https://x.test', 'x.test', false)$$, '23505', null, 'a used short name is refused');
select throws_ok($$select public.admin_save_source(null, 'Bad Slug', 'X', 'https://x.test', 'x.test', false)$$, '22023', null, 'a bad short name is refused');
select throws_ok($$select public.admin_save_source(null, 'x', '', 'https://x.test', 'x.test', false)$$, '22023', null, 'an empty name is refused');
select throws_ok($$select public.admin_save_source(null, 'x', 'X', 'x.test', 'x.test', false)$$, '22023', null, 'a homepage needs http(s)');
select lives_ok($$select public.admin_save_source('78100000-0000-4000-8000-000000000002', 'ignored', 'Outlet 2', 'https://two.test/', 'two.test', false)$$, 'an admin edits an outlet');
select results_eq($$select slug, name, paywalled from public.sources where id = '78100000-0000-4000-8000-000000000002'$$,
  $$values ('two'::text, 'Outlet 2'::text, false)$$, 'the short name does not change on edit');
select throws_ok($$select public.admin_save_source('78100000-0000-4000-8000-0000000000ff', null, 'X', 'https://x.test', 'x.test', false)$$, 'P0002', null, 'editing a removed outlet says so');
select lives_ok($$select public.admin_set_source_active('78100000-0000-4000-8000-000000000002', true)$$, 'an admin resumes an outlet');
select is((select active from public.sources where id = '78100000-0000-4000-8000-000000000002'), true, 'it is active again');
select throws_ok($$select public.admin_set_source_active('78100000-0000-4000-8000-0000000000ff', true)$$, 'P0002', null, 'pausing a removed outlet says so');
select isnt(public.admin_add_account('78100000-0000-4000-8000-000000000002', 'did:plc:two', 'news.two.test', 'domain_handle'), null, 'an account on the domain is added');
select isnt(public.admin_add_account('78100000-0000-4000-8000-000000000002', 'did:plc:twob', 'twonews.bsky.social', 'unverified'), null, 'an unverified account is added once confirmed');
select throws_ok($$select public.admin_add_account('78100000-0000-4000-8000-000000000002', 'did:plc:twoc', 'twonews2.bsky.social', 'domain_handle')$$, '22023', null, 'a domain proof the handle lacks is refused');
select throws_ok($$select public.admin_add_account('78100000-0000-4000-8000-000000000002', 'did:plc:one', 'one.test', 'bluesky_verified')$$,
  '23505', 'that Bluesky account already belongs to Outlet One', 'an account already used names its outlet');
select throws_ok($$select public.admin_add_account('78100000-0000-4000-8000-000000000002', 'not-a-did', 'x.two.test', 'domain_handle')$$, '22023', null, 'a bad Bluesky id is refused');
select throws_ok($$select public.admin_add_account('78100000-0000-4000-8000-0000000000ff', 'did:plc:z', 'z.test', 'unverified')$$, 'P0002', null, 'adding to a removed outlet says so');
select throws_ok($$select public.admin_remove_source('78100000-0000-4000-8000-000000000001', 'outlet one')$$, '22023', null, 'removing needs the exact name');
select lives_ok($$select public.admin_remove_source('78100000-0000-4000-8000-000000000001', 'Outlet One')$$, 'an admin removes an outlet by its name');
reset role;
select is((select count(*)::int from public.source_accounts where source_id = '78100000-0000-4000-8000-000000000001'), 0, 'its accounts are gone');
select is((select count(*)::int from public.items where source_id = '78100000-0000-4000-8000-000000000001'), 0, 'its stories are gone');
select is((select count(*)::int from public.reader_sources where source_id = '78100000-0000-4000-8000-000000000001'), 0, 'readers no longer follow it');

-- runs and errors
insert into public.source_accounts (id, source_id, did, handle, evidence, checked_at) values
  ('78200000-0000-4000-8000-000000000009', '78100000-0000-4000-8000-000000000002', 'did:plc:run', 'run.two.test', 'domain_handle', now());
insert into public.account_runs (account_id, worker_run_id, started_at, finished_at, status, posts_seen, posts_recorded, skipped, error_message) values
  ('78200000-0000-4000-8000-000000000009', '78400000-0000-4000-8000-000000000002', now() - interval '10 minutes', now() - interval '9 minutes', 'error', 3, 1, '{"no_card": 2}', 'timed out'),
  ('78200000-0000-4000-8000-000000000009', '78400000-0000-4000-8000-000000000001', now() - interval '20 minutes', now() - interval '19 minutes', 'ok', 5, 2, '{}', null);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"78000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
select results_eq($$select id, status, failing_accounts from public.admin_runs()$$,
  $$values ('78400000-0000-4000-8000-000000000002'::uuid, 'error'::text, 1::bigint), ('78400000-0000-4000-8000-000000000001'::uuid, 'success'::text, 0::bigint)$$,
  'passes are newest first with their failing accounts');
select results_eq($$select id from public.admin_runs(now() - interval '15 minutes', 10)$$,
  $$values ('78400000-0000-4000-8000-000000000001'::uuid)$$, 'older passes load with a cursor');
select throws_ok($$select * from public.admin_runs(null, 500)$$, '22023', null, 'a page is at most 200 passes');
select results_eq($$select handle, source_name, status, posts_recorded, skipped, error_message from public.admin_run_accounts('78400000-0000-4000-8000-000000000002')$$,
  $$values ('run.two.test'::text, 'Outlet 2'::text, 'error'::text, 1, '{"no_card": 2}'::jsonb, 'timed out'::text)$$, 'a pass shows each account''s result');
select results_eq($$select error_type from public.admin_pipeline_errors()$$,
  $$values ('KeyError'::text), ('TimeoutError'::text)$$, 'errors are listed by when they were last seen');
select is((select traceback from public.admin_pipeline_error('78500000-0000-4000-8000-000000000001')), 'Traceback...', 'one error includes its stack trace');

-- users: facts only
select results_eq($$select email, outlets_followed, gmail_connected, is_admin, is_owner, suspended_at from public.admin_users()$$,
  $$values ('owner@example.test'::text, 0::bigint, false, true, true, null::timestamptz),
    ('admin@example.test'::text, 0::bigint, false, true, false, null::timestamptz),
    ('reader@example.test'::text, 1::bigint, false, false, false, null::timestamptz),
    ('Leaving@Example.test'::text, 0::bigint, true, false, false, null::timestamptz)$$,
  'users show account facts, owner and admins first');
select is((select array_to_string(proargnames, ',') from pg_proc where proname = 'admin_users'),
  'id,email,created_at,last_sign_in_at,outlets_followed,gmail_connected,is_admin,is_owner,suspended_at',
  'the users list has only the agreed columns');

-- roles: owner only
select throws_ok($$select public.admin_set_admin('78000000-0000-4000-8000-0000000000a3', true)$$, '42501', null, 'an admin who is not the owner cannot grant the role');
select throws_ok($$select public.admin_set_admin('78000000-0000-4000-8000-0000000000a2', false)$$, '42501', null, 'nor revoke it, even their own');

-- suspend and delete: never administrators
select throws_ok($$select public.admin_suspend_user('78000000-0000-4000-8000-0000000000a1')$$, '42501', null, 'the owner cannot be suspended');
select throws_ok($$select public.admin_suspend_user('78000000-0000-4000-8000-0000000000a2')$$, '42501', null, 'an admin cannot be suspended');
select throws_ok($$select public.admin_delete_user('78000000-0000-4000-8000-0000000000a1', 'owner@example.test')$$, '42501', null, 'the owner cannot be deleted');
select throws_ok($$select public.admin_suspend_user('78000000-0000-4000-8000-0000000000ff')$$, 'P0002', null, 'suspending a missing account says so');
select lives_ok($$select public.admin_suspend_user('78000000-0000-4000-8000-0000000000a3')$$, 'an admin suspends a reader');
reset role;
select results_eq($$select suspended_by, (select banned_until from auth.users where id = s.user_id) = 'infinity'::timestamptz from public.suspensions s$$,
  $$values ('78000000-0000-4000-8000-0000000000a2'::uuid, true)$$, 'the suspension is recorded and sign-in is blocked');
select is((select count(*)::int from auth.sessions where user_id = '78000000-0000-4000-8000-0000000000a3'), 0, 'their sessions are ended');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"78000000-0000-4000-8000-0000000000a3","role":"authenticated"}', true);
select throws_ok($$select public.check_request()$$, '42501', 'this account is suspended', 'their next request is refused');
select is((select count(*)::int from public.reader_sources), 1, 'their data is kept');
select set_config('request.jwt.claims', '{"sub":"78000000-0000-4000-8000-0000000000a4","role":"authenticated"}', true);
select lives_ok($$select public.check_request()$$, 'other readers are not affected');
select set_config('request.jwt.claims', '{"sub":"78000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select throws_ok($$select public.admin_set_admin('78000000-0000-4000-8000-0000000000a3', true)$$, '22023', null, 'a suspended account cannot be made admin');
select lives_ok($$select public.admin_unsuspend_user('78000000-0000-4000-8000-0000000000a3')$$, 'an admin unsuspends a reader');
reset role;
select results_eq($$select (select count(*)::int from public.suspensions), (select banned_until from auth.users where id = '78000000-0000-4000-8000-0000000000a3')$$,
  $$values (0, null::timestamptz)$$, 'unsuspending clears the record and the sign-in block');

-- the owner
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"78000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select results_eq($$select * from public.admin_me()$$, $$values (true, true)$$, 'the owner is told so');
select lives_ok($$select public.admin_set_admin('78000000-0000-4000-8000-0000000000a3', true)$$, 'the owner grants the role');
select lives_ok($$select public.admin_set_admin('78000000-0000-4000-8000-0000000000a3', false)$$, 'and revokes it');
select throws_ok($$select public.admin_set_admin('78000000-0000-4000-8000-0000000000a1', false)$$, '42501', null, 'the owner cannot remove their own role');
select throws_ok($$select public.admin_suspend_user('78000000-0000-4000-8000-0000000000a1')$$, '42501', null, 'the owner cannot suspend themselves');
select throws_ok($$select public.admin_delete_user('78000000-0000-4000-8000-0000000000a2', 'admin@example.test')$$, '42501', null, 'the owner cannot delete an admin');
select throws_ok($$select public.admin_delete_user('78000000-0000-4000-8000-0000000000a4', 'someone@example.test')$$, '22023', null, 'deleting needs the account''s email');
select lives_ok($$select public.admin_delete_user('78000000-0000-4000-8000-0000000000a4', ' leaving@example.TEST ')$$, 'deleting a reader with their email');
reset role;
select is((select count(*)::int from auth.users where id = '78000000-0000-4000-8000-0000000000a4'), 0, 'the account is gone');
select is((select count(*)::int from public.gmail_accounts) + (select count(*)::int from public.outlet_requests)
  + (select count(*)::int from public.reader_sources where owner_id = '78000000-0000-4000-8000-0000000000a4'), 0, 'and everything it owned');
set local role service_role;
select throws_ok($$delete from public.admins where user_id = '78000000-0000-4000-8000-0000000000a1'$$, '42501', null, 'the owner''s row cannot be removed by the API roles');
select throws_ok($$update public.admins set is_owner = true where user_id = '78000000-0000-4000-8000-0000000000a2'$$, '42501', null, 'nor can the owner be moved');
reset role;

select * from finish();
rollback;
