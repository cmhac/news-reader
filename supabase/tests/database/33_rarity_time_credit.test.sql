begin;
select plan(27);
-- Spec 093: every news item and newsletter gets a ranking time, its feed time plus a credit of
-- 2 hours per halving of its source's 30-day posting rate below a reference (48 a day for outlets,
-- 2 a day for newsletters), capped at 12 hours. item_ranks holds it; feed_items exposes rank_time.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'one@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'two@example.test');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled, active) values
  ('10000000-0000-4000-8000-000000000001', 'busy', 'Busy', 'https://busy.test', 'busy.test', false, true),
  ('10000000-0000-4000-8000-000000000002', 'new', 'New', 'https://new.test', 'new.test', false, true),
  ('10000000-0000-4000-8000-000000000003', 'old', 'Old', 'https://old.test', 'old.test', false, true);
insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'daily@l.test', 'Twice daily', 'other', 'approved'),
  ('50000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000a1', 'alice@pub.test', 'Pub with Alice', 'other', 'approved'),
  ('50000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000000a1', 'bob@pub.test', 'Pub with Bob', 'other', 'approved'),
  ('50000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-0000000000a2', 'other@l.test', 'Other reader', 'other', 'approved');

-- the rule
select has_table('public', 'item_ranks', 'item_ranks exists');
select results_eq(
  $$select round(public.rarity_credit(r, ref)::numeric, 2) from (values
      (48::float8, 48::float8, 1), (96, 48, 2), (12, 48, 3), (1.0 / 30, 48, 4),
      (2, 2, 5), (1, 2, 6), (0.25, 2, 7), (1.0 / 30, 2, 8)) v(r, ref, n) order by n$$,
  $$values (0.00), (0.00), (4.00), (12.00), (0.00), (2.00), (6.00), (11.81)$$,
  'credit is 2 h per halving below the reference, between 0 and 12');

-- a busy outlet: 100 items over the last 2 days, so about 50 a day: no credit
insert into public.items (platform, external_id, url, title, source_id, published_at)
select 'news', 'b' || g, 'https://busy.test/' || g, 'Busy ' || g, '10000000-0000-4000-8000-000000000001',
  now() - interval '2 days' + g * interval '28 minutes'
from generate_series(0, 99) g;
select is((select round(r.credit_hours::numeric, 2) from public.item_ranks r join public.items i on i.id = r.item_id
  where i.external_id = 'b99'), 0.00, 'a busy outlet gets no credit');
select is((select round(r.rate::numeric) from public.item_ranks r join public.items i on i.id = r.item_id
  where i.external_id = 'b99'), round((100 / (99 * 28 / 1440.0))::numeric),
  'its rate counts the days watched since its first item');

-- a new outlet: 60 items over 3 days is about 20 a day, not 2 a day
insert into public.items (platform, external_id, url, title, source_id, published_at)
select 'news', 'n' || g, 'https://new.test/' || g, 'New ' || g, '10000000-0000-4000-8000-000000000002',
  now() - interval '3 days' + g * interval '72 minutes'
from generate_series(0, 59) g;
select ok((select r.rate between 19 and 21 from public.item_ranks r join public.items i on i.id = r.item_id
  where i.external_id = 'n59'), 'a new outlet is judged on the days it has been watched');
select is((select round(r.credit_hours::numeric, 1) from public.item_ranks r join public.items i on i.id = r.item_id
  where i.external_id = 'n59'), round((2 * ln(48 / (60 / (59 * 72 / 1440.0))) / ln(2))::numeric, 1),
  'its credit follows from that rate');
select is((select round(r.credit_hours::numeric, 2) from public.item_ranks r join public.items i on i.id = r.item_id
  where i.external_id = 'n0'), round((2 * ln(48.0) / ln(2))::numeric, 2),
  'an outlet''s first item counts as one item in one day');

-- an old outlet: days watched stop at 30, and items older than 30 days are not counted
insert into public.items (platform, external_id, url, title, source_id, published_at) values
  ('news', 'o1', 'https://old.test/1', 'Old 1', '10000000-0000-4000-8000-000000000003', now() - interval '60 days'),
  ('news', 'o2', 'https://old.test/2', 'Old 2', '10000000-0000-4000-8000-000000000003', now() - interval '1 hour');
select is((select round(r.rate::numeric, 4) from public.item_ranks r join public.items i on i.id = r.item_id
  where i.external_id = 'o2'), round((1 / 30.0)::numeric, 4), 'days watched stop at 30 and older items are left out');
select is((select round(r.credit_hours::numeric, 2) from public.item_ranks r join public.items i on i.id = r.item_id
  where i.external_id = 'o2'), 12.00, 'the credit never goes above 12 hours');

-- a newsletter sent twice a day: no credit
insert into public.items (platform, external_id, url, title, owner_id, sender_id, published_at)
select 'newsletter', 'd' || g, 'https://l.test/d' || g, 'Daily ' || g, '00000000-0000-4000-8000-0000000000a1',
  '50000000-0000-4000-8000-000000000001', now() - interval '30 days' + g * interval '12 hours'
from generate_series(1, 60) g;
select is((select round(r.credit_hours::numeric, 2) from public.item_ranks r join public.items i on i.id = r.item_id
  where i.external_id = 'd60'), 0.00, 'a newsletter sent twice a day gets no credit');

-- two senders of one publication, each weekly: each is its own source, over 30 days
insert into public.items (platform, external_id, url, title, owner_id, sender_id, published_at)
select 'newsletter', s || w, 'https://pub.test/' || s || w, 'Weekly', '00000000-0000-4000-8000-0000000000a1',
  case s when 'a' then '50000000-0000-4000-8000-000000000002'::uuid else '50000000-0000-4000-8000-000000000003'::uuid end,
  now() - (w * interval '7 days') - interval '1 hour'
from generate_series(0, 3) w, (values ('a'), ('c')) v(s);
select results_eq(
  $$select round(r.rate::numeric, 4), round(r.credit_hours::numeric, 2) from public.item_ranks r
    join public.items i on i.id = r.item_id where i.external_id in ('a0', 'c0') order by i.external_id$$,
  $$values (round((4 / 30.0)::numeric, 4), 7.81), (round((4 / 30.0)::numeric, 4), 7.81)$$,
  'each sender counts on its own, four a month over 30 days');
select is((select round(r.credit_hours::numeric, 2) from public.item_ranks r join public.items i on i.id = r.item_id
  where i.external_id = 'a3'), round((2 * ln(2 / (1 / 30.0)) / ln(2))::numeric, 2),
  'a sender''s oldest item counts only itself');
select results_eq(
  $$select r.rank_time = i.feed_time + r.credit_hours * interval '1 hour' from public.item_ranks r
    join public.items i on i.id = r.item_id where i.external_id = 'a0'$$,
  $$values (true)$$, 'rank time is feed time plus the credit');

-- same rate, different scales: a newsletter gets more than an outlet
select ok(public.rarity_credit(1, 2) < public.rarity_credit(1, 48), 'one a day: an outlet''s credit is larger than a newsletter''s');

-- every stored item is ranked; ranking again gives the same row (the backfill uses rank_items)
select is((select count(*)::int from public.items i where not exists (select 1 from public.item_ranks r where r.item_id = i.id)),
  0, 'every news item and newsletter has a ranking time');
create temp table before_rank as select * from public.item_ranks where item_id = (select id from public.items where external_id = 'a0');
delete from public.item_ranks where item_id = (select id from public.items where external_id = 'a0');
select public.rank_items(array(select i from public.items as i where external_id = 'a0'));
select results_eq(
  $$select rate, credit_hours, rank_time from public.item_ranks where item_id = (select id from public.items where external_id = 'a0')$$,
  $$select rate, credit_hours, rank_time from before_rank$$, 'rank_items works the ranking out again the same way');

-- the feed view
select has_column('public', 'feed_items', 'rank_time', 'feed_items has rank_time');
insert into public.items (platform, external_id, url, title, author_did, author_handle, post_kind, published_at)
values ('bluesky', 'at://x/1', 'https://bsky.app/1', 'Post', 'did:plc:one', 'one.test', 'original', now() - interval '2 hours');
select results_eq(
  $$select r.rate is null, r.credit_hours, f.rank_time = f.feed_time from public.feed_items f
    join public.item_ranks r on r.item_id = f.id where f.id = (select id from public.items where external_id = 'at://x/1')$$,
  $$values (true, 0::float8, true)$$, 'a Bluesky post ranks at its feed time, with no rate');
select is((select count(*)::int from public.feed_items), (select count(*)::int from public.items),
  'every item shows in the feed (none lacks a ranking)');
create temp table rank_plan (line text);
-- With sorting priced out, a Sort node can only mean no index gives this order.
set local enable_sort = off;
do $$
declare r record;
begin
  for r in execute $q$explain select id, rank_time from public.feed_items
    order by rank_time desc, id desc limit 50$q$ loop
    insert into rank_plan values (r."QUERY PLAN");
  end loop;
end $$;
reset enable_sort;
select is((select count(*)::int from rank_plan where line ilike '%Sort%'), 0,
  'a page in ranked order needs no sort node');

-- deleting an item deletes its ranking
delete from public.items where external_id = 'b0';
select is((select count(*)::int from public.item_ranks r where not exists (select 1 from public.items i where i.id = r.item_id)),
  0, 'rankings go with their item');

-- readers see rankings of the items they can see, and cannot write them
insert into public.items (platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('newsletter', 'x1', 'https://l.test/x1', 'Theirs', '00000000-0000-4000-8000-0000000000a2', '50000000-0000-4000-8000-000000000004', now());
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select ok((select count(*) from public.item_ranks r join public.items i on i.id = r.item_id where i.external_id = 'a0') = 1,
  'a reader sees the ranking of their own newsletter');
select ok((select count(*) from public.item_ranks r join public.items i on i.id = r.item_id where i.external_id = 'b99') = 1,
  'a reader sees the ranking of news');
select is((select count(*)::int from public.item_ranks r where r.item_id not in (select id from public.items)),
  0, 'a reader sees no ranking of an item they cannot see');
select is((select count(*)::int from public.feed_items where rank_time is null), 0, 'the view always has a rank_time');
select throws_ok($$insert into public.item_ranks (item_id, rate, credit_hours, rank_time)
  values ((select id from public.items where external_id = 'a0'), 1, 0, now())$$, '42501', null,
  'a reader cannot write rankings');
select throws_ok($$update public.item_ranks set credit_hours = 0$$, '42501', null, 'a reader cannot change rankings');
reset role;

select * from finish();
rollback;
