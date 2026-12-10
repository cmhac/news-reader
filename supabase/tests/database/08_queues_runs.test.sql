begin;
select plan(4);

select throws_ok($$insert into public.worker_runs (service, instance, items_seen) values ('news', 'i', -1)$$, '23514', null, 'worker run counts cannot be negative');
select lives_ok($$insert into public.worker_runs (service, instance) values ('news', 'i')$$, 'a worker run is recorded');
select is((select status::text from public.worker_runs where instance = 'i'), 'running', 'a new run starts as running');
set local role authenticated;
select throws_ok($$select * from public.worker_runs$$, '42501', null, 'readers cannot read worker runs');
reset role;

select * from finish();
rollback;
