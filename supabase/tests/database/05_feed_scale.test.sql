-- 200,000 items: a keyset page of 50 for one reader must use the feed_time index and need no sort node.
begin;
select plan(3);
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
-- Rankings are written by a trigger on insert; autovacuum would analyze them on a real database.
analyze public.item_ranks;
-- Spec 113: every item has a topic label and some are in story groups, so the view's topic and
-- story joins carry real rows.
insert into public.item_topics (item_id, model, status, main_path, model_version)
  select id, 'distilled', 'labelled', array['11000000', '20000593'], 'v1' from public.items;
analyze public.item_topics;
-- One story group per 20 items: each pairs two neighbouring items, so every page folds some cards.
create temp table pairs as
  select gen_random_uuid() as group_id, id as a,
         lead(id) over (order by feed_time desc, id desc) as b,
         row_number() over (order by feed_time desc, id desc) as n
  from public.items;
insert into public.story_groups (id, model, model_version, first_time)
  select group_id, 'distilled', 'v1', now() from pairs where n % 20 = 1 and b is not null;
insert into public.story_group_items (group_id, item_id, model, similarity)
  select group_id, a, 'distilled'::public.topic_model, 1 from pairs where n % 20 = 1 and b is not null
  union all
  select group_id, b, 'distilled', 0.95 from pairs where n % 20 = 1 and b is not null;
analyze public.story_groups;
analyze public.story_group_items;

select is((select count(*)::int from public.items), 200000, 'items loaded');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
create temp table plan_lines (line text);
grant all on plan_lines to authenticated;
do $$
declare r record;
begin
  for r in execute $q$explain select id, feed_time from public.feed_items
    where (feed_time, id) < (now(), 'ffffffff-ffff-4fff-8fff-ffffffffffff') and story_folded = false
    order by feed_time desc, id desc limit 50$q$ loop
    insert into plan_lines values (r."QUERY PLAN");
  end loop;
end $$;
select is((select count(*)::int from plan_lines where line ilike '%Sort%'), 0, 'a feed page needs no sort node');
-- Spec 113: a page narrowed to a topic keeps the same order without a sort.
truncate plan_lines;
do $$
declare r record;
begin
  for r in execute $q$explain select id, feed_time from public.feed_items
    where (feed_time, id) < (now(), 'ffffffff-ffff-4fff-8fff-ffffffffffff')
      and story_folded = false and topics @> array['20000593']
    order by feed_time desc, id desc limit 50$q$ loop
    insert into plan_lines values (r."QUERY PLAN");
  end loop;
end $$;
select is((select count(*)::int from plan_lines where line ilike '%Sort%'), 0, 'a topic page needs no sort node');
reset role;

select * from finish();
rollback;
