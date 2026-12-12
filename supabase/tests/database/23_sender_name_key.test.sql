begin;
select plan(19);
-- Spec 050: one newsletter sender per reader, address and sender name (case and spaces ignored).
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.test');

-- The generated key.
insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status) values
  ('50000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1', 'nyt@n.test', '  NYT   Cooking ', 'other', 'approved'),
  ('50000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000a1', 'nyt@n.test', null, 'other', 'pending');
select results_eq(
  $$select name_key from public.newsletter_senders order by id$$,
  $$values ('nyt cooking'::text), (''::text)$$,
  'the key ignores case and extra spaces; no name is the empty key'
);
select throws_ok(
  $$insert into public.newsletter_senders (owner_id, address, display_name, detected_as)
    values ('00000000-0000-4000-8000-0000000000a1', 'nyt@n.test', 'nyt cooking', 'other')$$,
  '23505', null, 'a second sender with the same address and key is refused'
);
select lives_ok(
  $$insert into public.newsletter_senders (owner_id, address, display_name, detected_as)
    values ('00000000-0000-4000-8000-0000000000a1', 'nyt@n.test', 'Wirecutter', 'other')$$,
  'another name on the same address is its own sender'
);
select throws_ok(
  $$update public.newsletter_senders set name_key = 'x'$$,
  '428C9', null, 'the key cannot be written'
);

-- The find-or-create function.
select is(
  (public.note_newsletter_sender('00000000-0000-4000-8000-0000000000a1', 'nyt@n.test', 'NYT COOKING', 'keyword')->>'created')::boolean,
  false, 'an existing name in another case is found, not created'
);
select is(
  public.note_newsletter_sender('00000000-0000-4000-8000-0000000000a1', 'nyt@n.test', 'nyt cooking', 'keyword')->'sender'->>'id',
  '50000000-0000-4000-8000-0000000000c1', 'it returns the existing sender'
);
select is(
  (select display_name || '|' || detected_as || '|' || status from public.newsletter_senders where id = '50000000-0000-4000-8000-0000000000c1'),
  '  NYT   Cooking |other|approved', 'finding never changes the existing sender'
);
select is(
  public.note_newsletter_sender('00000000-0000-4000-8000-0000000000a1', 'nyt@n.test', '   ', 'keyword')->'sender'->>'id',
  '50000000-0000-4000-8000-0000000000c2', 'a name of only spaces matches the nameless sender'
);
select is(
  (public.note_newsletter_sender('00000000-0000-4000-8000-0000000000a1', 'nyt@n.test', ' The New York Times ', 'keyword')->>'created')::boolean,
  true, 'a new name creates a sender'
);
select results_eq(
  $$select display_name, detected_as::text, status::text from public.newsletter_senders where name_key = 'the new york times'$$,
  $$values ('The New York Times'::text, 'keyword'::text, 'pending'::text)$$,
  'the new sender is trimmed, keeps the detection and waits for review'
);
select is(
  length(public.note_newsletter_sender('00000000-0000-4000-8000-0000000000a1', 'long@n.test', repeat('a', 250), 'other')->'sender'->>'display_name'),
  200, 'a long name is cut to 200 characters'
);
select is(
  (public.note_newsletter_sender('00000000-0000-4000-8000-0000000000a1', 'long@n.test', repeat('a', 200) || 'different', 'other')->>'created')::boolean,
  false, 'names that differ only after character 200 are the same sender'
);
select is(
  public.note_newsletter_sender('00000000-0000-4000-8000-0000000000a1', 'none@n.test', null, 'other')->'sender'->>'display_name',
  null, 'no name is stored as null'
);
select is(
  (select count(*)::int from public.newsletter_senders where address = 'nyt@n.test'),
  4, 'the shared address now has four senders'
);

-- Rejecting one sender deletes only its mail.
update public.newsletter_senders set status = 'approved' where id = '50000000-0000-4000-8000-0000000000c2';
insert into public.items (platform, external_id, url, title, feed_time, first_seen_at, owner_id, sender_id) values
  ('newsletter', 'g1', 'https://mail.google.com/mail/#all/g1', 'Cooking', now(), now(), '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-0000000000c1'),
  ('newsletter', 'g2', 'https://mail.google.com/mail/#all/g2', 'Nameless', now(), now(), '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-0000000000c2');
update public.newsletter_senders set status = 'rejected' where id = '50000000-0000-4000-8000-0000000000c1';
select results_eq(
  $$select external_id from public.items order by external_id$$,
  $$values ('g2'::text)$$,
  'rejecting one sender on a shared address keeps the other sender''s mail'
);

-- Only the worker (service role) may call it.
set local role service_role;
select lives_ok(
  $$select public.note_newsletter_sender('00000000-0000-4000-8000-0000000000a1', 'w@n.test', 'W', 'other')$$,
  'the service role can call it'
);
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select throws_ok(
  $$select public.note_newsletter_sender('00000000-0000-4000-8000-0000000000a1', 'x@n.test', 'X', 'other')$$,
  '42501', null, 'a reader cannot call it'
);
reset role;
set local role anon;
select throws_ok(
  $$select public.note_newsletter_sender('00000000-0000-4000-8000-0000000000a1', 'x@n.test', 'X', 'other')$$,
  '42501', null, 'anon cannot call it'
);
reset role;
select hasnt_index('public', 'newsletter_senders', 'newsletter_senders_owner_id_address_key', 'the address-only unique key is gone');

select * from finish();
rollback;
