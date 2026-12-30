begin;
select plan(11);
-- Spec 142: a main topic the bar's specific topics already cover is left out.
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

create function pg_temp.follow(k int, topics text[]) returns void language sql as $$
  insert into public.followed_topics (owner_id, topic_id) select pg_temp.uid(k), t from unnest(topics) t;
$$;

-- War is 20000056 inside 16000000; a peace process (20000073) is in the main topic only.
select pg_temp.reader(1); select pg_temp.follow(1, '{war}');
select pg_temp.add(1, '{16000000,20000056}', 6, 1);
select pg_temp.add(1, '{16000000,20000073}', 2, 1);
select pg_temp.add(1, '{05000000}', 1, 1);
select is(pg_temp.bar(1, 'main'), '05000000', 'three quarters covered: the main topic is left out');
select pg_temp.act(1);
set local role authenticated;
select is((select place from public.open_topic_bar() where topic_id = '05000000'), 1, 'the places have no gaps');
select is((select items from public.bar_topic_counts() where topic_id = '16000000'), 8, 'the left-out topic still has its count');
reset role;

select pg_temp.reader(2); select pg_temp.follow(2, '{war}');
select pg_temp.add(2, '{16000000,20000056}', 4, 1);
select pg_temp.add(2, '{16000000,20000073}', 2, 1);
select is(pg_temp.bar(2, 'main'), '', 'exactly two thirds is covered');

select pg_temp.reader(3); select pg_temp.follow(3, '{war}');
select pg_temp.add(3, '{16000000,20000056}', 3, 1);
select pg_temp.add(3, '{16000000,20000073}', 3, 1);
select is(pg_temp.bar(3, 'main'), '16000000', 'half covered stays');

-- Two specific topics of one main topic together.
select pg_temp.reader(4); select pg_temp.follow(4, '{ai,science}');
select pg_temp.add(4, '{13000000,20001298}', 2, 1);
select pg_temp.add(4, '{13000000,20000717}', 2, 1);
select pg_temp.add(4, '{13000000}', 2, 1);
select is(pg_temp.bar(4, 'main'), '', 'their stories are counted together');

select pg_temp.reader(5); select pg_temp.follow(5, '{ai,science}');
select pg_temp.add(5, '{13000000,20001298}', 1, 1);
select pg_temp.add(5, '{13000000,20001298,20000717}', 2, 1);
select pg_temp.add(5, '{13000000}', 3, 1);
select is(pg_temp.bar(5, 'main'), '13000000', 'a story in both counts once');

-- A specific topic that is not in the bar covers nothing.
select pg_temp.reader(6);
select pg_temp.add(6, '{16000000,20000056}', 5, 1);
select is(pg_temp.bar(6, 'main'), '16000000', 'not followed, busy or common');

select pg_temp.reader(7); select pg_temp.follow(7, '{movies,music,books,theater,media,food,travel,jobs,schools,tv}');
insert into public.topic_picks (owner_id, topic_id, kind) values (pg_temp.uid(7), 'war', 'busy');
select pg_temp.add(7, '{16000000,20000056}', 5, 1);
select is(pg_temp.bar(7, 'main'), '16000000', 'a busy topic past the tenth place covers nothing');
select is(pg_temp.bar(7, 'busy'), 'war', 'it is still returned');

select pg_temp.reader(8); select pg_temp.follow(8, '{war,16000000}');
select pg_temp.add(8, '{16000000,20000056}', 5, 1);
select is(pg_temp.bar(8, 'main'), '16000000', 'a followed main topic is never left out');

select * from finish();
rollback;
