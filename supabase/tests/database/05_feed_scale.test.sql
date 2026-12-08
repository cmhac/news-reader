-- 200,000 items: a keyset page of 50 for one reader must use the feed_time index and need no sort node.
begin;
select plan(2);
-- The local seed holds fake rows; these tests run on an empty database inside the transaction.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email)
  values ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.test');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled)
  select gen_random_uuid(), 's' || n, 'S' || n, 'https://s' || n || '.test', 's' || n || '.test', false
  from generate_series(1, 40) n;
insert into public.reader_sources (owner_id, source_id)
  select '00000000-0000-4000-8000-0000000000a1', id from public.sources where slug in (select 's' || n from generate_series(1, 20) n);
insert into public.items (platform, external_id, url, title, source_id, published_at, first_seen_at)
  select 'news', 'g' || n, 'https://x.test/' || n, 'Item ' || n, (select id from public.sources where slug = 's' || (n % 40 + 1)),
         now() - (n || ' seconds')::interval, now()
  from generate_series(1, 200000) n;
analyze public.items;

select is((select count(*)::int from public.items), 200000, 'items loaded');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
create temp table plan_lines (line text);
grant all on plan_lines to authenticated;
do $$
declare r record;
begin
  for r in execute $q$explain select id, feed_time from public.feed_items
    where (feed_time, id) < (now(), 'ffffffff-ffff-4fff-8fff-ffffffffffff')
    order by feed_time desc, id desc limit 50$q$ loop
    insert into plan_lines values (r."QUERY PLAN");
  end loop;
end $$;
select is((select count(*)::int from plan_lines where line ilike '%Sort%'), 0, 'a feed page needs no sort node');
reset role;

select * from finish();
rollback;
