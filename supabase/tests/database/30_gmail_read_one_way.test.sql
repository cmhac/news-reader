begin;
select plan(5);
-- Spec 086: Gmail read state never sets read state in the app. The worker function that applied
-- Gmail's read changes is gone; reading and unreading in the app still queue changes for Gmail.
-- The local seed holds fake rows; start empty.
delete from public.items;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'd@example.test');
insert into public.gmail_accounts (owner_id, email, sync_enabled_at) values
  ('00000000-0000-4000-8000-0000000000d1', 'd@gmail.test', now());
insert into public.newsletter_senders (id, owner_id, address, detected_as, status) values
  ('50000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000d1', 'one@l.test', 'other', 'approved');
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-0000000000d1', 'newsletter', 'd1', 'https://l.test/d1', 'One', '00000000-0000-4000-8000-0000000000d1', '50000000-0000-4000-8000-0000000000d1', now());
delete from public.gmail_sync_changes;

select hasnt_function('public', 'gmail_apply_read_states', array['uuid', 'text[]', 'text[]'],
  'the function that copied Gmail read state into the app is gone');
select is((select count(*)::int from public.reader_item_state where owner_id = '00000000-0000-4000-8000-0000000000d1'), 0,
  'a newly stored newsletter is unread in the app');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000d1"}', true);
insert into public.reader_item_state (owner_id, item_id) values
  ('00000000-0000-4000-8000-0000000000d1', '30000000-0000-4000-8000-0000000000d1');
reset role;
select results_eq($$select message_id, want_read from public.gmail_sync_changes$$,
  $$values ('d1'::text, true)$$, 'reading in the app still queues "read" for Gmail');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000d1"}', true);
select lives_ok($$select public.mark_items_unread(array['30000000-0000-4000-8000-0000000000d1'::uuid])$$, 'Mark unread runs');
reset role;
select results_eq($$select message_id, want_read from public.gmail_sync_changes$$,
  $$values ('d1'::text, false)$$, 'marking unread in the app still queues "unread" for Gmail');

select * from finish();
rollback;
