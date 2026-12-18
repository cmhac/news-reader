begin;
select plan(14);
-- The local seed holds fake rows; these tests run on an empty database inside the transaction.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@example.test');

set local role anon;
select throws_ok($$select public.connect_gmail('t', 'a@example.test')$$, '42501', null, 'anonymous callers cannot connect');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select lives_ok($$select public.connect_gmail('token-1', 'a@example.test', array['gmail.readonly'])$$, 'a reader connects Gmail');
reset role;
select is((select email from public.gmail_accounts where owner_id = '00000000-0000-4000-8000-0000000000a1'), 'a@example.test', 'the account row is created');
select ok((select connected_at is not null and needs_reconnect_since is null from public.gmail_accounts where owner_id = '00000000-0000-4000-8000-0000000000a1'), 'connected_at is set and no reconnect is pending');
select is(public.get_google_refresh_token('00000000-0000-4000-8000-0000000000a1'), 'token-1', 'the token is stored in Vault');
select is((select scopes from public.google_tokens where owner_id = '00000000-0000-4000-8000-0000000000a1'), array['gmail.readonly'], 'with its scopes');

-- the worker has synced and Google then revoked access
update public.gmail_accounts set history_id = '99', last_sync_at = '2026-12-09T09:00:00Z', watch_expires_at = '2026-12-10T00:00:00Z', needs_reconnect_since = '2026-12-09T10:00:00Z'
  where owner_id = '00000000-0000-4000-8000-0000000000a1';
select connected_at as first_connected from public.gmail_accounts where owner_id = '00000000-0000-4000-8000-0000000000a1' \gset

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select lives_ok($$select public.connect_gmail('token-2', 'a@example.test')$$, 'reconnecting with the same address works');
reset role;
select ok((select needs_reconnect_since is null and history_id = '99' and last_sync_at is not null and watch_expires_at is not null from public.gmail_accounts where owner_id = '00000000-0000-4000-8000-0000000000a1'), 'the same address clears the reconnect mark and keeps the sync position');
select is((select connected_at from public.gmail_accounts where owner_id = '00000000-0000-4000-8000-0000000000a1'), :'first_connected'::timestamptz, 'connected_at is kept');
select is(public.get_google_refresh_token('00000000-0000-4000-8000-0000000000a1'), 'token-2', 'the token was replaced');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
reset role;
-- a Gmail address saved before spec 096 that differs from the account's own (none on dev)
update public.gmail_accounts set email = 'old@gmail.test' where owner_id = '00000000-0000-4000-8000-0000000000a1';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select lives_ok($$select public.connect_gmail('token-3', 'a@example.test')$$, 'reconnecting moves an old address to the own one');
reset role;
select ok((select email = 'a@example.test' and history_id is null and last_sync_at is null and watch_expires_at is null from public.gmail_accounts where owner_id = '00000000-0000-4000-8000-0000000000a1'), 'a different address resets the sync position and watch');

set local role authenticated;
select throws_ok($$select public.connect_gmail('token-4', 'not-an-email')$$, '42501', null, 'a bad address is refused (spec 096: not the own address)');
reset role;
select is(public.get_google_refresh_token('00000000-0000-4000-8000-0000000000a1'), 'token-3', 'and the token change rolled back with it');

select * from finish();
rollback;
