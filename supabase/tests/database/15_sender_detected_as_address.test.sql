begin;
select plan(4);
-- Spec 020: the sender label gains the value 'address'.

select lives_ok($$select 'address'::public.sender_detected_as$$, 'address is a sender label');
select lives_ok($$select 'keyword'::public.sender_detected_as$$, 'the existing labels still work');
select throws_ok($$select 'medium'::public.sender_detected_as$$, '23514', null, 'an unknown label is refused');
select is(
  (select count(*)::int from pg_constraint where contypid = 'public.sender_detected_as'::regtype),
  1,
  'the domain has one check constraint'
);

select * from finish();
rollback;
