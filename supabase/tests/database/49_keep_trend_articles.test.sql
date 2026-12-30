begin;
select no_plan();
-- Spec 142: articles stay in their trend, a new name is a new trend, and only recent coverage counts.
delete from public.items;
delete from public.sources;
delete from public.trends;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('14200000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'reader142@example.test');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled)
select ('14210000-0000-4000-8000-00000000000' || n)::uuid, 'o' || n, 'Outlet ' || n, 'https://o' || n || '.test', 'o' || n || '.test', false
from generate_series(1, 6) n;
insert into public.reader_sources (owner_id, source_id) values
  ('14200000-0000-4000-8000-0000000000a1', '14210000-0000-4000-8000-000000000002'),
  ('14200000-0000-4000-8000-0000000000a1', '14210000-0000-4000-8000-000000000005');
select set_config('request.jwt.claims', '{"sub": "14200000-0000-4000-8000-0000000000a1", "role": "authenticated"}', true);

-- An article in a read: which outlet, and how many hours ago.
create function pg_temp.art(n int, p_hours numeric) returns jsonb language sql as $$
  select jsonb_build_object('source_id', '14210000-0000-4000-8000-00000000000' || n, 'url', 'https://o' || n || '.test/a',
    'title', 'Title ' || n, 'description', null, 'image_url', null, 'shared_at', now() - p_hours * interval '1 hour', 'trusted', true)
$$;
create function pg_temp.read(p_key text, p_name text, p_minutes int, variadic p_articles jsonb[]) returns void language sql as $$
  select public.record_trends(jsonb_build_array(jsonb_build_object('key', p_key, 'name', p_name, 'articles', to_jsonb(p_articles))), now() + make_interval(mins => p_minutes))
$$;
create function pg_temp.trend(p_name text) returns uuid language sql as $$ select id from public.trends where name = p_name $$;
create function pg_temp.outlets_in(p_name text) returns text language sql as $$
  select string_agg(substr(i.external_id, 10, 1), '' order by i.external_id) from public.trend_items ti
  join public.items i on i.id = ti.item_id where ti.trend_id = pg_temp.trend(p_name)
$$;
create function pg_temp.numbers(p_items uuid[]) returns text language sql as $$
  select string_agg(substr(i.external_id, 10, 1), '' order by u.place) from unnest(p_items) with ordinality u(id, place) join public.items i on i.id = u.id
$$;
-- Everything in the trend matches.
create function pg_temp.match(p_name text, p_minutes int) returns void language sql as $$
  select public.save_trend_matches(jsonb_build_array(jsonb_build_object('trend_id', t.id, 'named_at', t.named_at,
    'seen', a.ids, 'matching', a.ids, 'topics', '[]'::jsonb)), now() + make_interval(mins => p_minutes))
  from public.trends t, lateral (select jsonb_agg(item_id) as ids from public.trend_items where trend_id = t.id) a where t.name = p_name
$$;

select is((select count(*)::int from (values ('anon'), ('authenticated')) r(name)
  where has_function_privilege(r.name, 'public.trend_outlets(uuid, timestamptz)', 'execute')), 0, 'readers can''t call the count');

-- articles stay
select pg_temp.read('k1', 'Storm', 0, pg_temp.art(1, 1), pg_temp.art(2, 2), pg_temp.art(3, 3));
select pg_temp.read('k1', 'Storm', 10, pg_temp.art(3, 3), pg_temp.art(4, 1));
select is(pg_temp.outlets_in('Storm'), '1234', 'a later read only adds articles');
select pg_temp.match('Storm', 12);
select public.record_trends('[{"key": "k1", "name": "Storm", "articles": []}]', now() + interval '20 minutes');
select is(pg_temp.outlets_in('Storm'), '1234', 'a read without articles removes none');
select is((select outlets::int from public.trends where name = 'Storm'), 4, 'and the articles still count');
select isnt((select matched_at from public.trends where name = 'Storm'), null, 'with nothing new there is nothing to match');
select pg_temp.read('k2', 'Rain', 20, pg_temp.art(1, 1), pg_temp.art(5, 1));
select is(pg_temp.outlets_in('Rain'), '15', 'an article can be in two trends');
delete from public.items where external_id = 'https://o4.test/a';
select is(pg_temp.outlets_in('Storm'), '123', 'a deleted article leaves its trend');

-- a new name
create temp table before as select id, named_at from public.trends where name = 'Storm';
select results_eq($$select name from public.feed_trends()$$, $$values ('Storm')$$, 'the trend has a card');
select pg_temp.read('k1', 'Flood', 30, pg_temp.art(3, 3), pg_temp.art(6, 1));
select is(pg_temp.outlets_in('Storm'), '123', 'a rename leaves the old trend its articles');
select is((select count(*)::int from public.trend_items where trend_id = pg_temp.trend('Storm') and matches), 3, 'and their matches');
select is((select ended_at from public.trends where name = 'Storm'), now() + interval '30 minutes', 'and ends it');
select is(pg_temp.outlets_in('Flood'), '36', 'the new trend has only the new read''s articles');
select results_eq($$select outlets::int, named_at from public.trends where name = 'Flood'$$, $$values (0, now() + interval '30 minutes')$$, 'and starts from nothing');
select is((select count(*)::int from public.feed_trends()), 0, 'neither has a card');
select is((select jsonb_array_length(entries) from public.trend_entries(pg_temp.trend('Storm'))), 3, 'an open list of the old trend still loads');
select public.save_trend_matches(jsonb_build_array(jsonb_build_object('trend_id', b.id, 'named_at', b.named_at, 'seen', '[]'::jsonb, 'matching', '[]'::jsonb, 'topics', '["x"]'::jsonb))) from before b;
select is((select topics from public.trends where name = 'Flood'), '{}', 'a match made for the old trend does not reach the new one');
select is((select count(*)::int from public.trends where key = 'k1' and ended_at is null), 1, 'one name is live');
select throws_ok($$update public.trends set ended_at = null where name = 'Storm'$$, '23505', null, 'and never two');
select pg_temp.read('k1', 'Storm', 40, pg_temp.art(2, 2), pg_temp.art(6, 1));
select is(pg_temp.outlets_in('Storm'), '1236', 'a name that comes back goes on with its articles');
select results_eq($$select t.id, t.named_at, t.ended_at from public.trends t where t.name = 'Storm'$$, $$select id, named_at, null::timestamptz from before$$, 'as the same trend');
select isnt((select ended_at from public.trends where name = 'Flood'), null, 'and ends the other');
select public.miss_trends(array['k2'], now() + interval '50 minutes');
select public.miss_trends(array['k2'], now() + interval '60 minutes');
select isnt((select ended_at from public.trends where name = 'Storm'), null, 'a trend off the list ends');
select is(pg_temp.outlets_in('Storm'), '1236', 'with its articles');

-- recent coverage
delete from public.trends;
delete from public.items;
select pg_temp.read('k3', 'Quake', 0, pg_temp.art(1, 1), pg_temp.art(2, 3), pg_temp.art(3, 23), pg_temp.art(4, 40), pg_temp.art(5, 30));
select pg_temp.match('Quake', 0);
select is((select outlets::int from public.trends where name = 'Quake'), 3, 'only outlets with an article from the last 24 hours count');
select results_eq($$select outlets, pg_temp.numbers(item_ids) from public.feed_trends()$$, $$values (3, '21354')$$, 'a card has recent articles first, with followed outlets first');
select is((select pg_temp.numbers(array(select (e ->> 'id')::uuid from jsonb_array_elements(entries) with ordinality x(e, n) order by n)) from public.trend_entries(pg_temp.trend('Quake'))),
  '25134', 'the full list has all of them, followed outlets first');
select pg_temp.read('k3', 'Quake', 120, pg_temp.art(1, 1));
select is((select outlets::int from public.trends where name = 'Quake'), 2, 'the count falls as articles get older');
select is((select count(*)::int from public.feed_trends()), 0, 'and the card goes');
select is(pg_temp.outlets_in('Quake'), '12345', 'but not the articles');
select * from finish();
rollback;
