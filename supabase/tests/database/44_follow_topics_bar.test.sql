begin;
select plan(55);
-- Spec 121: followed, busy and common topics in the topic bar.
delete from public.items;
delete from public.sources;
delete from auth.users;

-- Each scenario is its own reader with their own outlets, so their items never mix.
create function pg_temp.uid(k int) returns uuid language sql immutable as
  $$ select ('00000000-0000-4000-8000-' || lpad(k::text, 12, '0'))::uuid $$;
create function pg_temp.src(k int, s int) returns uuid language sql immutable as
  $$ select ('10000000-0000-4000-8000-' || lpad((k * 10 + s)::text, 12, '0'))::uuid $$;
create function pg_temp.reader(k int, outlets int default 3) returns void language sql as $$
  insert into auth.users (id, instance_id, aud, role, email) values
    (pg_temp.uid(k), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'r' || k || '@example.test');
  insert into public.sources (id, slug, name, homepage_url, domain, paywalled, active)
    select pg_temp.src(k, s), 'o' || k || '-' || s, 'Outlet ' || k || '-' || s,
      'https://o' || k || '-' || s || '.test', 'o' || k || '-' || s || '.test', false, true
    from generate_series(1, outlets) s;
  insert into public.reader_sources (owner_id, source_id)
    select pg_temp.uid(k), pg_temp.src(k, s) from generate_series(1, outlets) s;
$$;
create sequence pg_temp.n;
-- n items filed under `path`, the first `from_h` hours old and `step_h` hours apart, outlets in turn.
create function pg_temp.add(k int, path text[], n int, from_h numeric, step_h numeric default 1,
  outlets int default 3, second text[] default null) returns uuid[] language plpgsql as $$
declare i int; v_id uuid; v_all uuid[] := '{}'; v_n bigint;
begin
  for i in 0..n - 1 loop
    v_n := nextval('pg_temp.n');
    insert into public.items (platform, external_id, url, title, source_id, published_at)
      values ('news', 'x' || v_n, 'https://x.test/' || v_n, 'Item ' || v_n, pg_temp.src(k, 1 + i % outlets),
        now() - make_interval(secs => ((from_h + i * step_h) * 3600)::int))
      returning id into v_id;
    insert into public.item_topics (item_id, model, owner_id, status, main_path, second_path, facets, model_version)
      values (v_id, 'distilled', null, 'labelled', path, second, '{}', 'distilled-1');
    v_all := v_all || v_id;
  end loop;
  return v_all;
end; $$;
-- Two weeks of ordinary items under a main topic, so there is a "usual". 126 before the window, 18 in it.
create function pg_temp.usual(k int, days int default 16) returns void language sql as $$
  select pg_temp.add(k, '{15000000}', days * 9, 1, 24.0 / 9);
$$;
create function pg_temp.act(k int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', pg_temp.uid(k), 'role', 'authenticated')::text, true);
$$;
create function pg_temp.bar(k int, p_kind text) returns text language plpgsql as $$
declare v text;
begin
  perform pg_temp.act(k);
  set local role authenticated;
  select string_agg(topic_id, ',' order by place) into v from public.open_topic_bar() where kind = p_kind;
  reset role;
  return coalesce(v, '');
end; $$;

-- Structure and rights -----------------------------------------------------------------------
select has_table('public', 'bar_topics', 'bar_topics exists');
select has_table('public', 'followed_topics', 'followed_topics exists');
select has_table('public', 'topic_picks', 'topic_picks exists');
select ok((select bool_and(relrowsecurity) from pg_class where oid in ('public.bar_topics'::regclass,
  'public.followed_topics'::regclass, 'public.topic_picks'::regclass)), 'every new table has RLS');
select is((select count(*) from public.bar_topics where is_main), 17::bigint, 'every main topic can be followed');
select is((select count(*) from public.bar_topics where not is_main), 48::bigint, 'the short list is seeded');
select is((select count(*) from public.bar_topics b, unnest(b.codes) c
  where not exists (select 1 from public.topics t where t.code = c)), 0::bigint, 'every code is a real topic');
select ok(not has_function_privilege('anon', 'public.open_topic_bar()', 'execute')
  and not has_function_privilege('anon', 'public.bar_topic_counts()', 'execute')
  and not has_function_privilege('anon', 'public.order_followed_topics(text[])', 'execute'),
  'signed-out visitors cannot call the functions');

-- The score (FR-008): items needed for a given usual ------------------------------------------
select ok(public.bar_topic_score(9, 2) >= 4 and public.bar_topic_score(8, 2) < 4, 'usual 2 needs 9');
select ok(public.bar_topic_score(13, 4) >= 4 and public.bar_topic_score(12, 4) < 4, 'usual 4 needs 13');
select ok(public.bar_topic_score(17, 6) >= 4 and public.bar_topic_score(16, 6) < 4, 'usual 6 needs 17');
select ok(public.bar_topic_score(24, 10) >= 4 and public.bar_topic_score(23, 10) < 4, 'usual 10 needs 24');

-- Busy ---------------------------------------------------------------------------------------
-- 1: AI has 8 new items; Space has 7. Every item is older than the bar's 48 hours only for the usual ones.
select pg_temp.reader(1); select pg_temp.usual(1);
select pg_temp.add(1, '{13000000,20000756,20000763,20001298}', 8, 1);
select pg_temp.add(1, '{11000000,20000574}', 7, 1);
select is(pg_temp.bar(1, 'busy'), 'ai', 'eight items from three outlets pass, seven do not');
-- Spec 142: every Science and tech item is AI, so that main topic is left out.
select is(pg_temp.bar(1, 'main'), '15000000,11000000', 'main topics follow, most items first');
select is((select count(*)::int from public.topic_picks where owner_id = pg_temp.uid(1) and kind = 'busy'), 1, 'the pick is kept');

-- 2: five pass; only the three furthest above usual show, in that order.
select pg_temp.reader(2); select pg_temp.usual(2);
select pg_temp.add(2, '{13000000,20000756,20000763,20001298}', 8, 1);
select pg_temp.add(2, '{11000000,20000574}', 12, 1);
select pg_temp.add(2, '{05000000,20000400}', 9, 1);
select pg_temp.add(2, '{09000000,20000509}', 10, 1);
select pg_temp.add(2, '{16000000,20000056}', 11, 1);
select is(pg_temp.bar(2, 'busy'), 'elections,war,jobs', 'at most three, the furthest above usual first');

-- 3: the narrower topic is the reason, so it is the one shown.
select pg_temp.reader(3); select pg_temp.usual(3);
select pg_temp.add(3, '{13000000,20000717,20000718}', 10, 1);
select pg_temp.add(3, '{13000000,20000717}', 2, 1);
select is(pg_temp.bar(3, 'busy'), 'space', 'Space explains the rise in Science');

-- 4: the broader topic passes without it, so the broader one is shown.
select pg_temp.reader(4); select pg_temp.usual(4);
select pg_temp.add(4, '{13000000,20000717,20000718}', 9, 1);
select pg_temp.add(4, '{13000000,20000717}', 9, 1);
select is(pg_temp.bar(4, 'busy'), 'science', 'Science passes on its own items too');

-- 5: two topics on mostly the same items show once.
select pg_temp.reader(5); select pg_temp.usual(5);
select pg_temp.add(5, '{02000000,20000106,20000107}', 9, 1, 1, 3, '{11000000,20000621,20000634}');
select pg_temp.add(5, '{02000000,20000106,20000107}', 2, 1);
select is(pg_temp.bar(5, 'busy'), 'courts', 'Immigration is the same items as Courts');

-- 6: two outlets only.
select pg_temp.reader(6, 2);
select pg_temp.add(6, '{15000000}', 144, 1, 24.0 / 9, 2);
select pg_temp.add(6, '{13000000,20000756,20000763,20001298}', 20, 1, 1, 2);
select is(pg_temp.bar(6, 'busy') || pg_temp.bar(6, 'common'), '', 'two sources are not enough');

-- 7: under 7 days of items before the 2-day window.
select pg_temp.reader(7); select pg_temp.usual(7, 8);
select pg_temp.add(7, '{13000000,20000756,20000763,20001298}', 9, 1);
select is(pg_temp.bar(7, 'busy'), '', 'no busy topics until there is a usual');

-- 8: a generally busy day lifts nothing: AI keeps its share while everything doubles.
select pg_temp.reader(8); select pg_temp.usual(8);
select pg_temp.add(8, '{13000000,20000756,20000763,20001298}', 42, 49, 7.9);
select pg_temp.add(8, '{15000000}', 25, 1);
select pg_temp.add(8, '{13000000,20000756,20000763,20001298}', 14, 1);
select is(pg_temp.bar(8, 'busy'), '', 'a busy day is not a busy topic');

-- 9: the same story from several outlets counts once.
select pg_temp.reader(9); select pg_temp.usual(9);
insert into public.story_groups (id, model, model_version, first_time) values
  ('60000000-0000-4000-8000-000000000009', 'distilled', 'distilled-1', now() - interval '9 hours');
insert into public.story_group_items (group_id, item_id, model, similarity)
  select '60000000-0000-4000-8000-000000000009', x, 'distilled', 0.95
  from unnest((pg_temp.add(9, '{13000000,20000756,20000763,20001298}', 9, 1))[1:3]) x;
select is(pg_temp.bar(9, 'busy'), '', 'nine cards on seven stories are seven items');
select pg_temp.act(9);
set local role authenticated;
select is((select items || '/' || recent_items from public.bar_topic_counts() where topic_id = 'ai'), '7/7', 'the counts say seven too');
reset role;

-- 10 to 13: how long a busy topic stays.
create function pg_temp.kept(k int, items int, ago interval) returns text language plpgsql as $$
begin
  perform pg_temp.reader(k); perform pg_temp.usual(k);
  if items > 0 then perform pg_temp.add(k, '{13000000,20000756,20000763,20001298}', items, 1); end if;
  insert into public.topic_picks (owner_id, topic_id, kind, started_at) values (pg_temp.uid(k), 'ai', 'busy', now() - ago);
  return pg_temp.bar(k, 'busy');
end; $$;
select is(pg_temp.kept(10, 0, '23 hours'), 'ai', 'it stays for its first 24 hours');
select is(pg_temp.kept(11, 6, '25 hours'), 'ai', 'then while it has six items and a score of 2.4');
select is(pg_temp.kept(12, 5, '25 hours'), '', 'and leaves with five');
select is((select count(*)::int from public.topic_picks where owner_id = pg_temp.uid(12)), 0, 'and is forgotten');
select is((select started_at from public.topic_picks where owner_id = pg_temp.uid(11)), now() - interval '25 hours', 'staying keeps the time it started');

-- 13: two are kept for their first day; one new place is left; a narrower topic waits for the broader one.
select pg_temp.reader(13); select pg_temp.usual(13);
insert into public.topic_picks (owner_id, topic_id, kind, started_at) values
  (pg_temp.uid(13), 'science', 'busy', now() - interval '3 hours'), (pg_temp.uid(13), 'jobs', 'busy', now() - interval '3 hours');
select pg_temp.add(13, '{13000000,20000717,20000718}', 14, 1);
select pg_temp.add(13, '{11000000,20000574}', 9, 1);
select pg_temp.add(13, '{05000000,20000400}', 8, 1);
select is(pg_temp.bar(13, 'busy'), 'science,elections,jobs', 'kept topics hold their places, and Space waits for Science');

-- Common (FR-012) ----------------------------------------------------------------------------
-- 14: the most common topic of each main topic, up to four.
select pg_temp.reader(14); select pg_temp.usual(14);
select pg_temp.add(14, '{01000000,20000002,20000005}', 30, 2, 12);
select pg_temp.add(14, '{01000000,20000002,20000018}', 28, 2, 12.5);
select pg_temp.add(14, '{05000000,20000400}', 29, 2, 12);
select is(pg_temp.bar(14, 'common'), 'movies,schools', 'one from each main topic, most items first');
select is(pg_temp.bar(14, 'busy'), '', 'steady topics are not busy');

-- 15: eleven items, or three days, are not enough.
select pg_temp.reader(15); select pg_temp.usual(15);
select pg_temp.add(15, '{05000000,20000400}', 11, 2, 12);
select pg_temp.add(15, '{09000000,20000509}', 15, 1, 4.7);
select is(pg_temp.bar(15, 'common'), '', 'twelve items on four days are needed');

-- 16, 17: a common topic leaves below nine.
create function pg_temp.still(k int, items int) returns text language plpgsql as $$
begin
  perform pg_temp.reader(k); perform pg_temp.usual(k);
  perform pg_temp.add(k, '{05000000,20000400}', items, 2, 14);
  perform pg_temp.add(k, '{05000000,20000400}', 14 - items, 170, 10);
  insert into public.topic_picks (owner_id, topic_id, kind) values (pg_temp.uid(k), 'schools', 'common');
  return pg_temp.bar(k, 'common');
end; $$;
select is(pg_temp.still(16, 9), 'schools', 'nine items keep it');
select is(pg_temp.still(17, 8), '', 'eight do not');

-- Following (FR-013, FR-014) -----------------------------------------------------------------
select pg_temp.act(14);
set local role authenticated;
insert into public.followed_topics (topic_id) values ('movies');
insert into public.followed_topics (topic_id) values ('ai');
insert into public.followed_topics (topic_id) values ('15000000');
select results_eq($$select topic_id from public.followed_topics order by position$$,
  $$values ('movies'), ('ai'), ('15000000')$$, 'a new follow goes to the end');
select public.order_followed_topics('{15000000,books,movies}');
select results_eq($$select topic_id from public.followed_topics order by position$$,
  $$values ('15000000'), ('movies'), ('ai')$$, 'the reader''s order; unknown ids are ignored, the rest keep theirs');
reset role;
select is(pg_temp.bar(14, 'common'), 'schools', 'one place is left after three follows; the topic already shown keeps it');
-- Spec 142: Schools holds all of Education, so that one is left out.
select is(pg_temp.bar(14, 'main'), '15000000,01000000', 'followed and uncovered main topics are listed');
select is((select count(*)::int from public.topic_picks where owner_id = pg_temp.uid(14) and topic_id = 'movies'), 0,
  'a followed topic is no longer a pick');

set local role authenticated;
insert into public.followed_topics (topic_id)
  select id from unnest('{tv,books,theater,media,food,travel,war}'::text[]) id;
select throws_ok($$insert into public.followed_topics (topic_id) values ('jobs')$$, '54000', null, 'an eleventh is refused');
select lives_ok($$insert into public.followed_topics (topic_id) values ('tv') on conflict do nothing$$, 'following again changes nothing');
select throws_ok($$insert into public.followed_topics (topic_id) values ('nonsense')$$, null, null, 'only listed topics');
select throws_ok($$insert into public.followed_topics (owner_id, topic_id) values (pg_temp.uid(1), 'ai')$$, '42501', null, 'never for someone else');
select throws_ok($$update public.followed_topics set topic_id = 'jobs'$$, '42501', null, 'a follow cannot turn into another');
delete from public.followed_topics where topic_id = 'tv';
select is((select count(*)::int from public.followed_topics), 9, 'unfollowing removes one');
select throws_ok($$insert into public.bar_topics (id, name, codes, main_code, is_main) values ('x', 'X', '{15000000}', '15000000', false)$$,
  '42501', null, 'readers cannot change the list');
reset role;
select pg_temp.act(1);
set local role authenticated;
select is((select count(*)::int from public.followed_topics), 0, 'another reader sees none of them');
select is((select count(*)::int from public.topic_picks), 1, 'nor the picks');
delete from public.followed_topics;
delete from public.topic_picks where topic_id <> 'ai';
insert into public.followed_topics (topic_id) values ('ai');
reset role;
select is(pg_temp.bar(1, 'busy'), '', 'a followed topic is not busy as well');
select is((select count(*)::int from public.followed_topics where owner_id = pg_temp.uid(14)), 9, 'and cannot delete them');
delete from auth.users where id = pg_temp.uid(14);
select is((select count(*)::int from public.followed_topics where owner_id = pg_temp.uid(14))
  + (select count(*)::int from public.topic_picks where owner_id = pg_temp.uid(14)), 0, 'both go with the account');

select set_config('request.jwt.claims', '', true);
select throws_ok('select * from public.open_topic_bar()', '42501', null, 'the bar needs a signed-in reader');

-- Setup (FR-016) -----------------------------------------------------------------------------
select pg_temp.act(1);
set local role authenticated;
select lives_ok($$select public.set_onboarding('in_progress', 6::smallint)$$, 'setup has six steps');
select throws_ok($$select public.set_onboarding('in_progress', 7::smallint)$$, '22023', null, 'and no seventh');
reset role;

select * from finish();
rollback;
