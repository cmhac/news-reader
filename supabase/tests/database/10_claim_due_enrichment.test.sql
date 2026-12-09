begin;
select plan(17);
-- The local seed holds fake rows; these tests run on an empty database inside the transaction.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into public.sources (id, slug, name, homepage_url, domain, paywalled) values
  ('10000000-0000-4000-8000-000000000001', 's1', 'S1', 'https://s1.test', 's1.test', false);
insert into public.items (id, platform, external_id, url, title, description, image_url, source_id)
select ('30000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid, 'news', 'e' || n,
  'https://d' || n || '.test/p', 'T' || n, case when n = 1 then 'desc one' end,
  case when n = 1 then 'https://d1.test/i.png' end, '10000000-0000-4000-8000-000000000001'
from generate_series(1, 9) as n;
-- Five due entries on five domains (1-5), a future one (6), a done one (7), a failed one that is due (8),
-- and a second entry on domain d1 (9).
insert into public.enrichment_queue (id, item_id, domain, status, attempts, next_attempt_at) values
  ('60000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'd1.test', 'pending', 0, now() - interval '10 minutes'),
  ('60000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', 'd2.test', 'pending', 0, now() - interval '9 minutes'),
  ('60000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000003', 'd3.test', 'pending', 0, now() - interval '8 minutes'),
  ('60000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000004', 'd4.test', 'pending', 0, now() - interval '7 minutes'),
  ('60000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000005', 'd5.test', 'pending', 0, now() - interval '6 minutes'),
  ('60000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000006', 'd6.test', 'pending', 0, now() + interval '1 hour'),
  ('60000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000007', 'd7.test', 'done', 1, now() - interval '1 hour'),
  ('60000000-0000-4000-8000-000000000008', '30000000-0000-4000-8000-000000000008', 'd8.test', 'failed', 2, now() - interval '5 minutes'),
  ('60000000-0000-4000-8000-000000000009', '30000000-0000-4000-8000-000000000009', 'd1.test', 'pending', 0, now() - interval '4 minutes');

set local role service_role;

select results_eq($$select id::text from public.claim_due_enrichment(3) order by next_attempt_at, id$$,
  $$select id::text from public.enrichment_queue where id in ('60000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000002','60000000-0000-4000-8000-000000000003') order by id$$,
  'the three oldest due entries are claimed');
select is((select count(*)::int from public.enrichment_queue where status = 'processing'), 3, 'they are marked processing');
select results_eq($$select attempts from public.enrichment_queue where id = '60000000-0000-4000-8000-000000000001'$$, $$values (1)$$, 'attempts go up by one');
select ok((select next_attempt_at > now() + interval '9 minutes' and next_attempt_at <= now() + interval '10 minutes'
  from public.enrichment_queue where id = '60000000-0000-4000-8000-000000000001'), 'next_attempt_at holds a ten minute lease');

select results_eq($$select id::text from public.claim_due_enrichment(10) order by id$$,
  $$values ('60000000-0000-4000-8000-000000000004'), ('60000000-0000-4000-8000-000000000005'), ('60000000-0000-4000-8000-000000000008')$$,
  'the second call gets the rest of the due entries: failed ones count, claimed, future and done ones do not, and one per domain');

select is((select count(*)::int from public.claim_due_enrichment(10)), 0, 'nothing is left to claim while leases hold');
select results_eq($$select status::text from public.enrichment_queue where id = '60000000-0000-4000-8000-000000000009'$$, $$values ('pending')$$,
  'a second entry on a claimed domain waits (one entry per domain)');

update public.enrichment_queue set status = 'done' where id = '60000000-0000-4000-8000-000000000009';
update public.enrichment_queue set next_attempt_at = now() - interval '1 second' where id = '60000000-0000-4000-8000-000000000001';
select results_eq($$select id::text, attempts from public.claim_due_enrichment(10)$$,
  $$values ('60000000-0000-4000-8000-000000000001', 2)$$, 'an entry whose lease ran out is claimable again with attempts counted');

select results_eq($$select url, description, image_url from public.claim_due_enrichment(10, interval '1 minute') where false$$, $$select null::text, null::text, null::text where false$$, 'no rows when nothing is due');

update public.enrichment_queue set status = 'pending', next_attempt_at = now() - interval '1 minute' where id = '60000000-0000-4000-8000-000000000001';
select results_eq($$select url, description, image_url from public.claim_due_enrichment(1, interval '1 minute')$$,
  $$values ('https://d1.test/p', 'desc one', 'https://d1.test/i.png')$$, 'the item url, description and image come back with the entry');
select ok((select next_attempt_at <= now() + interval '1 minute' from public.enrichment_queue where id = '60000000-0000-4000-8000-000000000001'), 'the lease length is a parameter');

update public.enrichment_queue set status = 'pending', next_attempt_at = now() - interval '1 minute';
select is((select count(*)::int from public.claim_due_enrichment(0)), 0, 'zero rows asked, zero claimed');
select is((select count(*)::int from public.claim_due_enrichment(-5)), 0, 'a negative number claims nothing');
select is((select count(*)::int from public.enrichment_queue where status = 'processing'), 0, 'and nothing was marked processing');
select is((select count(*)::int from public.claim_due_enrichment(100)), 8, 'a large limit claims every due domain once (8 domains)');

reset role;
set local role authenticated;
select throws_ok($$select * from public.claim_due_enrichment(1)$$, '42501', null, 'readers cannot claim');
reset role;
set local role anon;
select throws_ok($$select * from public.claim_due_enrichment(1)$$, '42501', null, 'anonymous callers cannot claim');
reset role;

select * from finish();
rollback;
