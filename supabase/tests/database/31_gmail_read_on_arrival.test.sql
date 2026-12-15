begin;
select plan(8);
-- Spec 090: a newsletter stored for a reader with Gmail sync on is marked read in Gmail on arrival,
-- and stays unread in the app. Pending senders (previews only) and readers without sync queue nothing.
delete from public.items;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e@example.test'),
  ('00000000-0000-4000-8000-0000000000e2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f@example.test');
insert into public.gmail_accounts (owner_id, email, sync_enabled_at) values
  ('00000000-0000-4000-8000-0000000000e1', 'e@gmail.test', now());
insert into public.gmail_accounts (owner_id, email) values
  ('00000000-0000-4000-8000-0000000000e2', 'f@gmail.test');
insert into public.newsletter_senders (id, owner_id, address, detected_as, status) values
  ('50000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000e1', 'one@l.test', 'other', 'approved'),
  ('50000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000000e1', 'wait@l.test', 'other', 'pending'),
  ('50000000-0000-4000-8000-0000000000e3', '00000000-0000-4000-8000-0000000000e2', 'one@l.test', 'other', 'approved');
delete from public.gmail_sync_changes;

-- a waiting sender only gets a text preview: nothing is queued
insert into public.newsletter_previews (owner_id, sender_id, message_id, subject, snippet, received_at) values
  ('00000000-0000-4000-8000-0000000000e1', '50000000-0000-4000-8000-0000000000e2', 'w1', 'Hi', 'Hello', now());
select is((select count(*)::int from public.gmail_sync_changes), 0, 'a pending sender preview queues nothing for Gmail');

-- an approved sender's newsletter: label and read for Gmail, unread in the app
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-0000000000e1', 'newsletter', 'e1', 'https://l.test/e1', 'One', '00000000-0000-4000-8000-0000000000e1', '50000000-0000-4000-8000-0000000000e1', now());
select results_eq($$select message_id, add_label, want_read from public.gmail_sync_changes$$,
  $$values ('e1'::text, true, true)$$, 'an arriving newsletter is queued to be labelled and marked read in Gmail');
select is((select count(*)::int from public.reader_item_state where owner_id = '00000000-0000-4000-8000-0000000000e1'), 0,
  'it is still unread in the app');

-- a reader without sync gets nothing
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-0000000000e2', 'newsletter', 'e2', 'https://l.test/e2', 'Two', '00000000-0000-4000-8000-0000000000e2', '50000000-0000-4000-8000-0000000000e3', now());
select is((select count(*)::int from public.gmail_sync_changes where owner_id = '00000000-0000-4000-8000-0000000000e2'), 0,
  'a reader without sync has nothing queued');

-- the app's latest action wins: read it here, then mark it unread here
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000e1"}', true);
insert into public.reader_item_state (owner_id, item_id) values
  ('00000000-0000-4000-8000-0000000000e1', '30000000-0000-4000-8000-0000000000e1');
reset role;
select results_eq($$select want_read from public.gmail_sync_changes where owner_id = '00000000-0000-4000-8000-0000000000e1'$$,
  $$values (true)$$, 'reading in the app wants it read');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000e1"}', true);
select lives_ok($$select public.mark_items_unread(array['30000000-0000-4000-8000-0000000000e1'::uuid])$$, 'Mark unread runs');
reset role;
select results_eq($$select message_id, add_label, want_read from public.gmail_sync_changes where owner_id = '00000000-0000-4000-8000-0000000000e1'$$,
  $$values ('e1'::text, true, false)$$, 'Mark unread in the app replaces the arrival "read" and keeps the label');

-- a repeat insert for the same item keeps the reader's wish
delete from public.gmail_sync_changes;
insert into public.gmail_sync_changes (owner_id, item_id, message_id, add_label, want_read) values
  ('00000000-0000-4000-8000-0000000000e1', '30000000-0000-4000-8000-0000000000e1', 'e1', false, false);
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-0000000000e3', 'newsletter', 'e3', 'https://l.test/e3', 'Three', '00000000-0000-4000-8000-0000000000e1', '50000000-0000-4000-8000-0000000000e1', now());
select results_eq($$select message_id, add_label, want_read from public.gmail_sync_changes order by message_id$$,
  $$values ('e1'::text, false, false), ('e3'::text, true, true)$$, 'other rows are untouched by a new arrival');

select * from finish();
rollback;
