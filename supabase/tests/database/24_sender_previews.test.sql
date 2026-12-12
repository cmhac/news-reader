begin;
select plan(16);
-- Spec 052: text-only previews of a waiting sender's newest emails, deleted on any decision.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@example.test');
insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status) values
  ('52000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1', 'w@n.test', 'Waiting', 'other', 'pending'),
  ('52000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000a1', 'a@n.test', 'Approved', 'other', 'approved'),
  ('52000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000a2', 'o@n.test', 'Other reader', 'other', 'pending');

-- Saving: waiting senders only, a repeat changes nothing, long text is cut.
select is(public.note_newsletter_preview('52000000-0000-4000-8000-0000000000c2', 'm0', 'S', 'x', now()),
  false, 'an approved sender gets no preview');
select is(public.note_newsletter_preview('52000000-0000-4000-8000-0000000000c1', 'm1', repeat('s', 400), repeat('x', 400), now() - interval '6 days'),
  true, 'a waiting sender gets a preview');
select is(public.note_newsletter_preview('52000000-0000-4000-8000-0000000000c1', 'm1', 'again', 'again', now()),
  true, 'a repeat of the same message is accepted');
select results_eq(
  $$select char_length(subject), char_length(snippet) from public.newsletter_previews where message_id = 'm1'$$,
  $$values (300, 200)$$, 'subject cut to 300 and snippet to 200; the repeat changed nothing');
select is(public.note_newsletter_preview('52000000-0000-4000-8000-0000000000c1', 'm9', null, null, now()),
  true, 'missing subject and snippet are allowed');
select is((select subject || snippet from public.newsletter_previews where message_id = 'm9'), '', 'they become empty text');
select is(public.note_newsletter_preview('52000000-0000-4000-8000-00000000ffff', 'm0', 'S', 'x', now()),
  false, 'an unknown sender gets nothing');

-- Keeping the 5 newest.
select public.note_newsletter_preview('52000000-0000-4000-8000-0000000000c1', 'm' || i, 'S' || i, 'x', now() - (i || ' days')::interval)
  from generate_series(2, 5) i;
select is(public.note_newsletter_preview('52000000-0000-4000-8000-0000000000c1', 'old', 'Old', 'x', now() - interval '20 days'),
  false, 'an email older than the 5 kept is not kept');
select results_eq(
  $$select message_id from public.newsletter_previews where sender_id = '52000000-0000-4000-8000-0000000000c1' order by received_at desc$$,
  $$values ('m9'::text), ('m2'), ('m3'), ('m4'), ('m5')$$, 'only the 5 newest remain');
select public.note_newsletter_preview('52000000-0000-4000-8000-0000000000c3', 'z1', 'Theirs', 'x', now());

-- Readers see only their own and cannot write.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select is((select count(*)::int from public.newsletter_previews), 5, 'a reader sees only their own previews');
select throws_ok($$insert into public.newsletter_previews (owner_id, sender_id, message_id, received_at)
  values ('00000000-0000-4000-8000-0000000000a1', '52000000-0000-4000-8000-0000000000c1', 'x', now())$$,
  '42501', null, 'a reader cannot add a preview');
select throws_ok($$select public.note_newsletter_preview('52000000-0000-4000-8000-0000000000c1', 'x', 's', 'x', now())$$,
  '42501', null, 'a reader cannot call the saving function');
-- Deciding (as the reader would) deletes the previews.
update public.newsletter_senders set status = 'rejected' where id = '52000000-0000-4000-8000-0000000000c1';
reset role;
select is((select count(*)::int from public.newsletter_previews where sender_id = '52000000-0000-4000-8000-0000000000c1'),
  0, 'rejecting deletes the previews');

-- Undo back to waiting clears the fill marker; approving deletes too.
update public.newsletter_senders set previews_filled_at = now() where id = '52000000-0000-4000-8000-0000000000c1';
update public.newsletter_senders set status = 'pending' where id = '52000000-0000-4000-8000-0000000000c1';
select is((select previews_filled_at from public.newsletter_senders where id = '52000000-0000-4000-8000-0000000000c1'),
  null, 'returning to waiting clears the fill marker');
update public.newsletter_senders set status = 'approved' where id = '52000000-0000-4000-8000-0000000000c3';
select is((select count(*)::int from public.newsletter_previews where sender_id = '52000000-0000-4000-8000-0000000000c3'),
  0, 'approving deletes the previews');

-- Deleting a sender (as Gmail disconnect does) deletes its previews.
select public.note_newsletter_preview('52000000-0000-4000-8000-0000000000c1', 'n1', 'S', 'x', now());
delete from public.newsletter_senders where id = '52000000-0000-4000-8000-0000000000c1';
select is((select count(*)::int from public.newsletter_previews), 0, 'deleting the sender deletes its previews');

select * from finish();
rollback;
