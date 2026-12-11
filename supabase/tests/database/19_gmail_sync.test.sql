begin;
select plan(31);
-- Spec 040: Gmail label and read-state sync queue, filled by triggers and connect_gmail.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@example.test');
insert into public.newsletter_senders (id, owner_id, address, detected_as, status) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'one@l.test', 'other', 'approved'),
  ('50000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000a1', 'two@l.test', 'other', 'approved'),
  ('50000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000000b2', 'three@l.test', 'other', 'approved');

-- shape and access
select has_table('public', 'gmail_sync_changes', 'the queue table exists');
select col_type_is('public', 'gmail_accounts', 'sync_enabled_at', 'timestamp with time zone', 'gmail_accounts.sync_enabled_at');
select col_type_is('public', 'gmail_accounts', 'label_id', 'text', 'gmail_accounts.label_id');
select ok((select relrowsecurity from pg_class where oid = 'public.gmail_sync_changes'::regclass), 'the queue has row level security');
select ok(not has_table_privilege('authenticated', 'public.gmail_sync_changes', 'select'), 'readers cannot read the queue');
select ok(not has_table_privilege('anon', 'public.gmail_sync_changes', 'select'), 'anonymous callers cannot read the queue');

-- a read-only grant queues nothing
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select lives_ok($$select public.connect_gmail('token-1', 'a@gmail.test', array['https://www.googleapis.com/auth/gmail.readonly'])$$, 'a reader connects read-only');
reset role;
select is((select sync_enabled_at from public.gmail_accounts where owner_id = '00000000-0000-4000-8000-0000000000a1'), null, 'a read-only grant leaves sync off');
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-000000000001', 'newsletter', 'm1', 'https://l.test/1', 'First', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '3 hours'),
  ('30000000-0000-4000-8000-000000000002', 'newsletter', 'm2', 'https://l.test/2', 'Second', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000002', now() - interval '2 hours');
insert into public.reader_item_state (owner_id, item_id) values ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.gmail_sync_changes), 0, 'nothing is queued while the grant is read-only');

-- the upgrade queues a one-time catch-up of stored newsletters with their app read state
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select lives_ok($$select public.connect_gmail('token-2', 'a@gmail.test', array['https://www.googleapis.com/auth/gmail.modify'])$$, 'the reader grants gmail.modify');
reset role;
select ok((select sync_enabled_at is not null from public.gmail_accounts where owner_id = '00000000-0000-4000-8000-0000000000a1'), 'sync is on');
select results_eq(
  $$select item_id::text, message_id, add_label, want_read from public.gmail_sync_changes order by message_id$$,
  $$values ('30000000-0000-4000-8000-000000000001', 'm1', true, true), ('30000000-0000-4000-8000-000000000002', 'm2', true, false)$$,
  'every stored newsletter is queued once with its label and app read state'
);
select sync_enabled_at as first_enabled from public.gmail_accounts where owner_id = '00000000-0000-4000-8000-0000000000a1' \gset
delete from public.gmail_sync_changes;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select lives_ok($$select public.connect_gmail('token-3', 'a@gmail.test', array['https://www.googleapis.com/auth/gmail.modify'])$$, 'connecting again with gmail.modify works');
reset role;
select is((select count(*)::int from public.gmail_sync_changes), 0, 'a second connect does not queue the catch-up again');
select is((select sync_enabled_at from public.gmail_accounts where owner_id = '00000000-0000-4000-8000-0000000000a1'), :'first_enabled'::timestamptz, 'and keeps the first sync time');

-- new newsletters queue the label only (arrival read state is left alone)
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-000000000003', 'newsletter', 'm3', 'https://l.test/3', 'Third', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '1 hour');
select results_eq(
  $$select message_id, add_label, want_read from public.gmail_sync_changes$$,
  $$values ('m3'::text, true, null::boolean)$$,
  'a stored newsletter queues the label and no read state'
);

-- read changes in the app keep one row with the latest wish
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
insert into public.reader_item_state (owner_id, item_id) values ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000003');
reset role;
select results_eq(
  $$select message_id, add_label, want_read from public.gmail_sync_changes$$,
  $$values ('m3'::text, true, true)$$,
  'reading it keeps the label and wants it read'
);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select lives_ok($$select public.mark_items_unread(array['30000000-0000-4000-8000-000000000003'::uuid])$$, 'Mark unread runs');
reset role;
select results_eq(
  $$select count(*)::int, bool_and(want_read = false) from public.gmail_sync_changes$$,
  $$values (1, true)$$,
  'Mark unread replaces the wish in the same row'
);
delete from public.gmail_sync_changes;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select lives_ok($$select public.mark_all_read(now())$$, 'Mark all read runs');
reset role;
select results_eq(
  $$select message_id, add_label, want_read from public.gmail_sync_changes order by message_id$$,
  $$values ('m2'::text, false, true), ('m3'::text, false, true)$$,
  'Mark all read queues each newly read newsletter'
);

-- news items and other readers are never queued
insert into public.newsletter_senders (id, owner_id, address, detected_as, status) values
  ('50000000-0000-4000-8000-000000000009', '00000000-0000-4000-8000-0000000000b2', 'x@l.test', 'other', 'approved');
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-000000000009', 'newsletter', 'm9', 'https://l.test/9', 'Theirs', '00000000-0000-4000-8000-0000000000b2', '50000000-0000-4000-8000-000000000009', now());
select is((select count(*)::int from public.gmail_sync_changes where owner_id = '00000000-0000-4000-8000-0000000000b2'), 0, 'a reader without sync gets nothing queued');

-- the worker applies Gmail-side read changes without echoing them back, and pending app changes win
delete from public.gmail_sync_changes;
insert into public.gmail_sync_changes (owner_id, item_id, message_id, want_read) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000002', 'm2', true);
set local role authenticated;
select throws_ok(
  $$select * from public.gmail_apply_read_states('00000000-0000-4000-8000-0000000000a1', array['m1'], array[]::text[])$$,
  '42501', null, 'readers cannot call the worker function'
);
reset role;
set local role service_role;
select results_eq(
  $$select * from public.gmail_apply_read_states('00000000-0000-4000-8000-0000000000a1', array['m9', 'zz'], array['m1', 'm2'])$$,
  $$values (0, 1, 3)$$,
  'the worker marks unread, skips pending, foreign and unknown ids'
);
reset role;
select is((select count(*)::int from public.reader_item_state where owner_id = '00000000-0000-4000-8000-0000000000a1' and item_id = '30000000-0000-4000-8000-000000000001'), 0, 'm1 is unread in the app');
select is((select count(*)::int from public.reader_item_state where owner_id = '00000000-0000-4000-8000-0000000000a1' and item_id = '30000000-0000-4000-8000-000000000002'), 1, 'm2 keeps the app state because an app change is pending');
select results_eq(
  $$select message_id, want_read from public.gmail_sync_changes$$,
  $$values ('m2'::text, true)$$,
  'no echo was queued'
);

-- rejecting a sender and disconnecting leave no queued rows and raise no error
insert into public.gmail_sync_changes (owner_id, item_id, message_id, add_label) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000001', 'm1', true);
select lives_ok($$update public.newsletter_senders set status = 'rejected', decided_at = now() where id = '50000000-0000-4000-8000-000000000001'$$, 'rejecting a sender with read items works');
select is((select count(*)::int from public.gmail_sync_changes where message_id in ('m1', 'm3')), 0, 'its pending changes are gone');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select lives_ok($$select public.disconnect_gmail()$$, 'disconnecting works');
reset role;
select is((select count(*)::int from public.gmail_sync_changes), 0, 'and leaves nothing queued');

select * from finish();
rollback;
