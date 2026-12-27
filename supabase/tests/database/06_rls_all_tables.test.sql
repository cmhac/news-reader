-- Guard for every table in public: RLS on, no anon access, and nothing granted beyond what a policy covers.
begin;
select plan(3);

select is(
  (select array_agg(c.relname order by c.relname)::text from pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  null, 'every public table has row-level security on');

select is(
  (select count(*)::int from information_schema.role_table_grants
   where table_schema = 'public' and grantee = 'anon'),
  0, 'anon holds no table privileges in public');

select is(
  (select array_agg(table_name::text order by table_name)::text from information_schema.role_table_grants g
   where table_schema = 'public' and grantee = 'authenticated' and privilege_type in ('INSERT', 'UPDATE', 'DELETE')
     and table_name in ('sources', 'source_accounts', 'items', 'item_posts', 'account_runs', 'short_links',
       'short_link_services', 'outlet_short_links', 'skipped_links',
       'pending_posts', 'newsletter_bodies', 'newsletter_images', 'storage_cleanup', 'worker_runs',
       'pipeline_errors', 'gmail_accounts', 'google_tokens')),
  null, 'readers never write catalogue, items, queues, runs or service-owned tables');

select * from finish();
rollback;
