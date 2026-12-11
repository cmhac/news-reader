begin;
select plan(9);
-- Spec 035: the sender's newest message reference, written by the Gmail worker only.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@example.test');
insert into public.newsletter_senders (id, owner_id, address, detected_as, status) values
  ('50000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a1', 'n@l.test', 'other', 'pending');

select results_eq(
  $$select latest_message_id is null, latest_message_at is null from public.newsletter_senders$$,
  $$values (true, true)$$,
  'a new sender has no reference'
);
select throws_ok(
  $$update public.newsletter_senders set latest_message_id = 'only-id@l.test'$$,
  '23514', null, 'an id without a time is refused'
);
select throws_ok(
  $$update public.newsletter_senders set latest_message_at = now()$$,
  '23514', null, 'a time without an id is refused'
);

set local role service_role;
select lives_ok(
  $$update public.newsletter_senders set latest_message_id = 'abc@l.test', latest_message_at = '2026-12-11T14:00:00Z'$$,
  'the worker (service role) records the reference'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select results_eq(
  $$select latest_message_id, latest_message_at from public.newsletter_senders$$,
  $$values ('abc@l.test'::text, '2026-12-11T14:00:00Z'::timestamptz)$$,
  'the owner reads it'
);
select throws_ok(
  $$update public.newsletter_senders set latest_message_id = 'x@l.test', latest_message_at = now()$$,
  '42501', null, 'the owner cannot change it'
);
select lives_ok($$update public.newsletter_senders set status = 'approved'$$, 'the owner still decides');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b2"}', true);
select is((select count(*)::int from public.newsletter_senders), 0, 'another reader does not see it');
reset role;

select throws_ok(
  $$update public.newsletter_senders set latest_message_id = '', latest_message_at = now()$$,
  '23514', null, 'an empty id is refused'
);

select * from finish();
rollback;
