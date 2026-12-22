-- Spec 117: the classifier's training runs and the owner's real test list are closed to everyone
-- but the secret key.
begin;
select plan(6);

select results_eq(
  $$select id, public from storage.buckets where id in ('classifier-datasets', 'classifier-test-data') order by id$$,
  $$values ('classifier-datasets', false), ('classifier-test-data', false)$$,
  'both buckets exist and are private'
);
select is(
  (select count(*)::int from pg_policies where schemaname = 'storage' and tablename = 'objects'
    and concat(qual, with_check) ~ 'classifier-(datasets|test-data)'),
  0,
  'no policy opens them'
);

insert into storage.objects (bucket_id, name) values
  ('classifier-datasets', 'newsletter-sender/runs/r/state.json'),
  ('classifier-test-data', 'newsletter-sender/test-list.json');

set local role anon;
select is((select count(*)::int from storage.objects where bucket_id like 'classifier-%'), 0, 'a visitor sees nothing in them');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('classifier-test-data', 'x')$$,
  '42501', null, 'a visitor cannot add to them'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000011701"}', true);
select is((select count(*)::int from storage.objects where bucket_id like 'classifier-%'), 0, 'a signed-in reader sees nothing in them');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('classifier-datasets', 'x')$$,
  '42501', null, 'a signed-in reader cannot add to them'
);
reset role;

select * from finish();
rollback;
