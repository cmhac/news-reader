begin;
select no_plan();
-- Spec 150: each check of Bluesky's trends saves its numbers, and nothing is ever overwritten.
delete from public.trend_snapshot_names;

select ok(c.relrowsecurity, c.relname || ' has row-level security') from pg_class c
where c.oid in ('public.trend_snapshot_names'::regclass, 'public.trend_snapshots'::regclass) order by c.relname;
select is((select count(*)::int from information_schema.role_table_grants where table_schema = 'public'
  and grantee in ('anon', 'authenticated') and table_name in ('trend_snapshot_names', 'trend_snapshots')), 0, 'readers have no access to the tables');
select is((select count(*)::int from (values ('anon'), ('authenticated')) r(name)
  where has_function_privilege(r.name, 'public.record_trend_snapshots(jsonb, timestamptz)', 'execute')), 0, 'readers can''t save snapshots');

create function pg_temp.row(p_key text, p_name text, p_posts int) returns jsonb language sql as $$
  select jsonb_build_object('key', p_key, 'name', p_name, 'post_count', p_posts, 'likes', 5, 'reposts', 4, 'replies', 3, 'quotes', 2, 'posts', 10, 'posts_15', 2, 'posts_30', 4, 'posts_60', 8)
$$;

select is(public.record_trend_snapshots(jsonb_build_array(pg_temp.row('k1', 'Storm', 90), pg_temp.row('k2', 'Rain', 10)), '2027-01-01 10:00Z'), 2, 'one snapshot a trend');
select is(public.record_trend_snapshots(jsonb_build_array(pg_temp.row('k1', 'Storm', 90)), '2027-01-01 10:10Z'), 1, 'another check adds another, also when nothing moved');
select is(public.record_trend_snapshots(jsonb_build_array(pg_temp.row('k1', 'Storm', 500)), '2027-01-01 10:10Z'), 0, 'the same check is not saved twice');
select is((select s.post_count from public.trend_snapshots s where s.taken_at = '2027-01-01 10:10Z'), 90, 'and nothing is overwritten');
select is(public.record_trend_snapshots(jsonb_build_array(pg_temp.row('k1', 'Flood', 120)), '2027-01-01 10:20Z'), 1, 'a renamed trend is saved');
select is((select string_agg(n.name || ' ' || c.total, ', ' order by n.name) from public.trend_snapshot_names n
  join lateral (select count(*) as total from public.trend_snapshots s where s.name_id = n.id) c on true where n.key = 'k1'),
  'Flood 1, Storm 2', 'each name keeps its own snapshots under the same Bluesky trend');
select is(public.record_trend_snapshots('[{"key": "k3", "name": "Quiet", "post_count": null, "likes": null, "reposts": null, "replies": null, "quotes": null, "posts": null}]', '2027-01-01 10:20Z'), 1, 'numbers can be missing');
select is(public.record_trend_snapshots(null, now()), 0, 'nothing to save');
select throws_ok($$ select public.record_trend_snapshots('[{"key": "k4", "name": "Bad", "post_count": -1}]', now()) $$, '23514', null, 'no negative counts');
select throws_ok($$ select public.record_trend_snapshots('[{"key": "k4", "name": "Bad", "likes": 1}]', now()) $$, '23514', null, 'totals come together');
select throws_ok($$ select public.record_trend_snapshots('[{"key": "", "name": "Bad"}]', now()) $$, '23514', null, 'a trend has a key');

-- who says "breaking"
delete from public.items;
delete from public.sources;
delete from public.trends;
select is((select string_agg(public.says_breaking(w)::int::text, '' order by n) from unnest(array[
  'BREAKING: strikes', 'Breaking news from Iran', 'This is breaking.', 'A record-breaking day', 'Car breaking down', 'Breaking Bad returns', 'groundbreaking', null
]) with ordinality u(w, n)), '11100000', 'only the alert word');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled)
select ('15010000-0000-4000-8000-00000000000' || n)::uuid, 'o' || n, 'Outlet ' || n, 'https://o' || n || '.test', 'o' || n || '.test', false
from generate_series(1, 5) n;
select public.record_trends(jsonb_build_array(jsonb_build_object('key', 'b1', 'name', 'Blast', 'articles', (
  select jsonb_agg(jsonb_build_object('source_id', ('15010000-0000-4000-8000-00000000000' || n)::uuid, 'url', 'https://o' || n || '.test/a',
    'title', case n when 1 then 'BREAKING: blast' when 4 then 'Breaking: other story' else 'Blast' end,
    'description', null, 'image_url', null, 'shared_at', now(), 'trusted', true)) from generate_series(1, 4) n))));
insert into public.item_posts (item_id, author_did, uri, posted_at, text, counts_read_at)
select id, 'did:plc:o2', 'at://did:plc:o2/app.bsky.feed.post/1', now(), 'BREAKING: a blast', now() from public.items where external_id = 'https://o2.test/a';
update public.trend_items set matches = false where item_id = (select id from public.items where external_id = 'https://o4.test/a');
select public.record_trend_snapshots(jsonb_build_array(pg_temp.row('b1', 'Blast', 1) || jsonb_build_object('outlet_words', jsonb_build_array(
  jsonb_build_object('source_id', '15010000-0000-4000-8000-000000000005', 'words', 'Breaking: more'),
  jsonb_build_object('source_id', '15010000-0000-4000-8000-000000000001', 'words', 'BREAKING again'),
  jsonb_build_object('source_id', '15010000-0000-4000-8000-000000000003', 'words', 'Photos of the blast')))), '2027-01-01 11:00Z');
select is((select s.breaking_outlets from public.trend_snapshots s where s.taken_at = '2027-01-01 11:00Z'), 3,
  'headlines, outlet posts and the feed count each outlet once, and unrelated articles not at all');
select is((select breaking_outlets from public.trend_snapshots s join public.trend_snapshot_names n on n.id = s.name_id where n.key = 'k3'), null, 'unknown when the posts were not read');

set local role service_role;
select is(public.record_trend_snapshots(jsonb_build_array(pg_temp.row('k5', 'Worker', 1)), now()), 1, 'the worker can save');
reset role;

select * from finish();
rollback;
