begin;
select plan(27);
-- Spec 118: moving approved newsletters out of the Gmail inbox. Off by default, changed only by its
-- own reader, and only stored newsletters from approved senders are ever asked to leave the inbox.
delete from public.items;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@example.test'),
  ('00000000-0000-4000-8000-0000000000a3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c@example.test');
insert into public.gmail_accounts (owner_id, email, sync_enabled_at) values
  ('00000000-0000-4000-8000-0000000000a1', 'a@gmail.test', now()),
  ('00000000-0000-4000-8000-0000000000a2', 'b@gmail.test', now()),
  ('00000000-0000-4000-8000-0000000000a3', 'c@gmail.test', null);
insert into public.newsletter_senders (id, owner_id, address, detected_as, status) values
  ('50000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a1', 'yes@l.test', 'other', 'approved'),
  ('50000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000a1', 'no@l.test', 'other', 'approved'),
  ('50000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-0000000000a2', 'yes@l.test', 'other', 'approved');

create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims', format('{"sub":"00000000-0000-4000-8000-0000000000%s"}', who), true);
$$;
create function pg_temp.letter(n text, owner text, sender text) returns void language sql as $$
  insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
    (('30000000-0000-4000-8000-0000000000' || n)::uuid, 'newsletter', 'm' || n, 'https://l.test/' || n, n,
     ('00000000-0000-4000-8000-0000000000' || owner)::uuid, ('50000000-0000-4000-8000-0000000000' || sender)::uuid, now());
$$;

-- off by default
select is((select count(*)::int from public.gmail_accounts where move_newsletters_since is not null), 0, 'moving is off for every reader');
select pg_temp.letter('01', 'a1', 'a1');
select results_eq($$select add_label, want_read, leave_inbox from public.gmail_sync_changes where message_id = 'm01'$$,
  $$values (true, true, false)$$, 'while it is off, an arriving newsletter is labelled and read but stays in the inbox');

-- who may change it
select ok(not has_function_privilege('anon', 'public.set_move_newsletters(boolean)', 'execute'), 'signed-out visitors cannot call it');
select ok(not has_function_privilege('authenticated', 'public.gmail_queue_inbox_moves(uuid, timestamptz, text[])', 'execute'), 'readers cannot queue moves themselves');
select ok(has_function_privilege('service_role', 'public.gmail_queue_inbox_moves(uuid, timestamptz, text[])', 'execute'), 'the worker can queue moves');
set local role authenticated;
select set_config('request.jwt.claims', '{}', true);
select throws_ok('select public.set_move_newsletters(true)', '42501', 'not signed in', 'no session is refused');
select pg_temp.act_as('a1');
select throws_ok($$update public.gmail_accounts set move_newsletters_since = now()$$, '42501', null, 'readers cannot write the row directly');
select pg_temp.act_as('a3');
select throws_ok('select public.set_move_newsletters(true)', 'P0001', null, 'a read-only connection cannot turn it on');
select lives_ok('select public.set_move_newsletters(false)', 'turning off is always allowed');

-- on, for the caller only
select pg_temp.act_as('a1');
select lives_ok('select public.set_move_newsletters(true)', 'a reader turns it on');
reset role;
select results_eq($$select owner_id::text, inbox_cleared_at is null from public.gmail_accounts where move_newsletters_since is not null$$,
  $$values ('00000000-0000-4000-8000-0000000000a1', true)$$, 'only their own row changes, with the clear-out still to do');

-- arriving while on
delete from public.gmail_sync_changes;
select pg_temp.letter('02', 'a1', 'a1');
select pg_temp.letter('03', 'a2', 'a3');
select results_eq($$select message_id, leave_inbox from public.gmail_sync_changes order by message_id$$,
  $$values ('m02'::text, true), ('m03'::text, false)$$, 'arrivals leave the inbox only for the reader who turned it on');

-- the clear-out
select pg_temp.letter('04', 'a1', 'a2');
update public.newsletter_senders set status = 'rejected' where id = '50000000-0000-4000-8000-0000000000a2';
delete from public.gmail_sync_changes;
insert into public.gmail_sync_changes (owner_id, item_id, message_id, want_read, attempts) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000001', 'm01', false, 3);
select is(public.gmail_queue_inbox_moves('00000000-0000-4000-8000-0000000000a1', '2020-01-01', array['m01']), 0, 'a clear-out from an older turn-on does nothing');
select is((select inbox_cleared_at from public.gmail_accounts where owner_id = '00000000-0000-4000-8000-0000000000a1'), null, 'and the clear-out is still to do');
select is(
  (select public.gmail_queue_inbox_moves(owner_id, move_newsletters_since, array['m01', 'm03', 'm04', 'other'])
   from public.gmail_accounts where owner_id = '00000000-0000-4000-8000-0000000000a1'),
  1, 'only a stored newsletter of this reader from an approved sender is queued');
select results_eq($$select message_id, add_label, want_read, leave_inbox, attempts::int from public.gmail_sync_changes$$,
  $$values ('m01'::text, true, true, true, 0)$$, 'it is labelled, marked read and leaves the inbox');
select isnt((select inbox_cleared_at from public.gmail_accounts where owner_id = '00000000-0000-4000-8000-0000000000a1'), null, 'the clear-out is recorded as done');
select is((select count(*)::int from public.reader_item_state), 0, 'nothing is marked read in the app');

-- turning on again while on keeps the clear-out done
set local role authenticated;
select public.set_move_newsletters(true);
reset role;
select isnt((select inbox_cleared_at from public.gmail_accounts where owner_id = '00000000-0000-4000-8000-0000000000a1'), null, 'a repeated turn-on does not clear the inbox again');

-- a newsletter already moved is not moved again by reading it
delete from public.gmail_sync_changes;
set local role authenticated;
insert into public.reader_item_state (owner_id, item_id) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000001');
reset role;
select results_eq($$select message_id, want_read, leave_inbox from public.gmail_sync_changes$$,
  $$values ('m01'::text, true, false)$$, 'reading in the app never asks for a move');

-- turning off
select pg_temp.letter('05', 'a1', 'a1');
set local role authenticated;
select lives_ok('select public.set_move_newsletters(false)', 'a reader turns it off');
reset role;
select results_eq($$select add_label, want_read, leave_inbox from public.gmail_sync_changes where message_id = 'm05'$$,
  $$values (true, true, false)$$, 'a waiting newsletter keeps its label and read mark but no longer moves');
select is((select count(*)::int from public.gmail_accounts where move_newsletters_since is not null or inbox_cleared_at is not null), 0, 'both times are cleared');

-- losing the permission turns it off; needing a reconnect does not
set local role authenticated;
select public.set_move_newsletters(true);
reset role;
select pg_temp.letter('06', 'a1', 'a1');
update public.gmail_accounts set needs_reconnect_since = now() where owner_id = '00000000-0000-4000-8000-0000000000a1';
select isnt((select move_newsletters_since from public.gmail_accounts where owner_id = '00000000-0000-4000-8000-0000000000a1'), null, 'needing a reconnect keeps the choice');
update public.gmail_accounts set sync_enabled_at = null where owner_id = '00000000-0000-4000-8000-0000000000a1';
select is((select move_newsletters_since from public.gmail_accounts where owner_id = '00000000-0000-4000-8000-0000000000a1'), null, 'a read-only grant turns it off');
select is((select leave_inbox from public.gmail_sync_changes where message_id = 'm06'), false, 'and stops waiting moves');

-- the table's own rule
select throws_ok($$insert into public.gmail_sync_changes (owner_id, item_id, message_id, want_read, leave_inbox) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000002', 'm02', true, true)$$, '23514', null, 'nothing leaves the inbox without the label');

select * from finish();
rollback;
