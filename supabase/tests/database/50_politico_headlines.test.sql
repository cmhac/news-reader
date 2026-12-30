begin;
select no_plan();
-- Spec 144: the cleanup of stored Politico headlines, run again here on sample rows.
delete from public.items;
insert into public.sources (id, slug, name, homepage_url, domain, paywalled)
values ('14400000-0000-4000-8000-000000000001', 'o144', 'Outlet 144', 'https://o144.test', 'o144.test', false);
insert into public.items (platform, external_id, url, title, source_id, first_seen_at, feed_time)
select 'news', 'https://o144.test/' || n, 'https://o144.test/' || n, title, '14400000-0000-4000-8000-000000000001', now(), now()
from (values (1, 'Storm hits the coast politi.co/4Ab1cDe'), (2, 'What politi.co/about says of the storm'),
  (3, 'politi.co/4Ab1cDe'), (4, 'Why developers love Node.js/React')) v(n, title);
do $$
begin
  execute (select statements[1] from supabase_migrations.schema_migrations where version = '20261230170000');
end $$;
select results_eq($$select title from public.items order by external_id$$, $$values ('Storm hits the coast'),
  ('What politi.co/about says of the storm'), ('politi.co/4Ab1cDe'), ('Why developers love Node.js/React')$$,
  'only a link at the end of a headline is cut');
select * from finish();
rollback;
