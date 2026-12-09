begin;
select plan(14);
-- The local seed holds fake rows; these tests run on an empty database inside the transaction.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@example.test');
insert into public.newsletter_senders (id, owner_id, address, detected_as, status) values
  ('50000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a1', 'n@l.test', 'other', 'approved');
insert into public.gmail_accounts (owner_id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', 'b@example.test');

-- sender preference
select is((select always_load_remote_images from public.newsletter_senders), false, 'remote images are not loaded automatically by default');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select lives_ok($$update public.newsletter_senders set always_load_remote_images = true$$, 'the owner turns it on');
select is((select always_load_remote_images from public.newsletter_senders), true, 'and reads it back');
select lives_ok($$update public.newsletter_senders set always_load_remote_images = false$$, 'the owner turns it off again');
select throws_ok($$update public.newsletter_senders set address = 'z@l.test'$$, '42501', null, 'the owner still cannot change the address');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b2"}', true);
update public.newsletter_senders set always_load_remote_images = true;
reset role;
select is((select always_load_remote_images from public.newsletter_senders), false, 'another reader cannot change it');

-- rejecting still deletes mail, whatever the preference
update public.newsletter_senders set always_load_remote_images = true;
update public.newsletter_senders set status = 'rejected';
select is((select status::text from public.newsletter_senders), 'rejected', 'a sender with the preference on can still be rejected');

-- gmail reconnect
select is((select needs_reconnect_since from public.gmail_accounts where owner_id = '00000000-0000-4000-8000-0000000000a1'), null, 'no reconnect needed by default');

set local role service_role;
update public.gmail_accounts set needs_reconnect_since = '2026-12-09T10:00:00Z' where owner_id in ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000b2');
reset role;
select is((select count(*)::int from public.gmail_accounts where needs_reconnect_since is not null), 2, 'the service role records it');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select is((select needs_reconnect_since from public.gmail_accounts), '2026-12-09T10:00:00Z'::timestamptz, 'the owner reads it');
select is((select count(*)::int from public.gmail_accounts), 1, 'and only their own account');
select throws_ok($$update public.gmail_accounts set needs_reconnect_since = null$$, '42501', null, 'the owner cannot set or clear it directly');
select lives_ok($$select public.save_google_refresh_token('new-token', array['gmail.readonly'])$$, 'the owner reconnects by saving a new token');
reset role;
select results_eq($$select owner_id::text, needs_reconnect_since is null from public.gmail_accounts order by owner_id$$,
  $$values ('00000000-0000-4000-8000-0000000000a1', true), ('00000000-0000-4000-8000-0000000000b2', false)$$, 'only the reconnecting reader is cleared');

select * from finish();
rollback;
