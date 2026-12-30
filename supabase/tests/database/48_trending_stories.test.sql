begin;
select no_plan();
-- Spec 141: trends, their articles, the sites found in them and the health of reading them.
delete from public.items;
delete from public.sources;
delete from public.found_sites;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('14100000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin141@example.test'),
  ('14100000-0000-4000-8000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'reader141@example.test'),
  ('14100000-0000-4000-8000-0000000000a3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'nobody141@example.test');
insert into public.admins (user_id) values ('14100000-0000-4000-8000-0000000000a1');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled)
select ('14110000-0000-4000-8000-00000000000' || n)::uuid, 'o' || n, 'The Outlet ' || n, 'https://o' || n || '.test', 'o' || n || '.test', false
from generate_series(1, 6) n;
insert into public.source_accounts (source_id, did, handle, evidence, checked_at)
select ('14110000-0000-4000-8000-00000000000' || n)::uuid, 'did:plc:o' || n, 'o' || n || '.test', 'domain_handle', now()
from generate_series(1, 6) n;
insert into public.reader_sources (owner_id, source_id) values
  ('14100000-0000-4000-8000-0000000000a2', '14110000-0000-4000-8000-000000000003'),
  ('14100000-0000-4000-8000-0000000000a2', '14110000-0000-4000-8000-000000000004');

create function pg_temp.sign_in(p_user text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', '14100000-0000-4000-8000-0000000000' || p_user, 'role', 'authenticated')::text, true);
end $$;
create function pg_temp.src(n int) returns uuid language sql as $$ select ('14110000-0000-4000-8000-00000000000' || n)::uuid $$;
-- An article in a read: which outlet, how many minutes ago, trusted.
create function pg_temp.art(n int, p_ago int, p_trusted boolean default true, p_story text default 'storm') returns jsonb language sql as $$
  select jsonb_build_object('source_id', pg_temp.src(n), 'url', 'https://o' || n || '.test/' || p_story,
    'title', 'Storm ' || n, 'description', 'Rain', 'image_url', null, 'shared_at', now() - make_interval(mins => p_ago), 'trusted', p_trusted)
$$;
create function pg_temp.read(p_key text, p_name text, variadic p_articles jsonb[]) returns void language sql as $$
  select public.record_trends(jsonb_build_array(jsonb_build_object('key', p_key, 'name', p_name, 'articles', to_jsonb(p_articles))))
$$;
create function pg_temp.item(n int, p_story text default 'storm') returns uuid language sql as $$
  select id from public.items where external_id = 'https://o' || n || '.test/' || p_story
$$;
create function pg_temp.trend(p_key text) returns uuid language sql as $$ select id from public.trends where key = p_key $$;
create function pg_temp.match(p_key text, p_same uuid, variadic p_items uuid[]) returns void language sql as $$
  select public.save_trend_matches(jsonb_build_array(jsonb_build_object('trend_id', t.id, 'named_at', t.named_at,
    'seen', (select jsonb_agg(item_id) from public.trend_items where trend_id = t.id), 'matching', to_jsonb(p_items),
    'topics', jsonb_build_array('17000000'), 'same_as', p_same))) from public.trends t where t.key = p_key
$$;

-- closed to readers
select ok(c.relrowsecurity, c.relname || ' has row-level security') from pg_class c
where c.oid in ('public.trends'::regclass, 'public.trend_items'::regclass, 'public.found_sites'::regclass, 'public.trend_health'::regclass) order by c.relname;
select is((select count(*)::int from information_schema.role_table_grants where table_schema = 'public'
  and grantee in ('anon', 'authenticated') and table_name in ('trends', 'trend_items', 'found_sites', 'trend_health')), 0, 'readers have no access to the tables');
select is((select count(*)::int from pg_proc p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('record_trends', 'miss_trends', 'live_trends', 'record_trend_pass', 'found_sites_known', 'found_site_room', 'plain_name',
    'record_found_site', 'keep_outlet_removed', 'trend_match_work', 'save_trend_matches', 'trend_outage', 'admin_alerts_due', 'admin_alert_sent', 'reader_trend_items')
  and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))), 0, 'readers can''t call the workers'' functions');
select is((select count(*)::int from pg_proc p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('feed_trends', 'trend_entries', 'admin_trend_health', 'admin_found_sites', 'admin_dismiss_found_site')
  and has_function_privilege('anon', p.oid, 'execute')), 0, 'signed-out visitors can''t call any');

-- storing a read
select pg_temp.read('t/1', 'Storm', pg_temp.art(1, 50), pg_temp.art(2, 40), pg_temp.art(3, 30), pg_temp.art(4, 20), pg_temp.art(5, 10), pg_temp.art(6, 5, false));
select is((select count(*)::int from public.items), 5, 'an article nobody vouches for is not stored');
select is((select route::text from public.item_routes where item_id = pg_temp.item(1)), 'trends', 'a stored article says a trend added it');
select ok(not public.posted_by_outlet(pg_temp.src(1), 'https://o1.test/storm'), 'its outlet did not post it');
insert into public.items (platform, external_id, url, title, source_id, first_seen_at, feed_time)
values ('news', 'https://o6.test/storm', 'https://o6.test/storm', 'Kept headline', pg_temp.src(6), now(), now() - interval '5 minutes');
select pg_temp.read('t/1', 'Storm', pg_temp.art(1, 50), pg_temp.art(2, 40), pg_temp.art(3, 30), pg_temp.art(4, 20), pg_temp.art(5, 10), pg_temp.art(6, 5, false));
select is((select count(*)::int from public.trend_items), 6, 'an article the app has is used without a second share');
select is((select title from public.items where id = pg_temp.item(6)), 'Kept headline', 'and keeps its own headline');
insert into public.shared_stories (source_id, url, story_date, first_shared_at, state) values (pg_temp.src(1), 'https://o1.test/gone', current_date, now(), 'removed');
select pg_temp.read('t/9', 'Gone', pg_temp.art(1, 5, true, 'gone'));
select is(pg_temp.item(1, 'gone'), null, 'a story an administrator removed does not come back');
select pg_temp.read('t/9', 'Gone', pg_temp.art(1, 4400, true, 'aged'));
select is(pg_temp.item(1, 'aged'), null, 'an article first shared more than 3 days ago is not stored');
insert into public.items (platform, external_id, url, title, source_id, first_seen_at, feed_time)
values ('news', 'https://o1.test/known', 'https://o1.test/known', 'Known', pg_temp.src(1), now(), now() - interval '4 days');
select pg_temp.read('t/9', 'Gone', pg_temp.art(1, 5, true, 'known'));
select is((select count(*)::int from public.trend_items where item_id = pg_temp.item(1, 'known')), 0, 'an article the app has had for more than 3 days is left out');
delete from public.items where id = pg_temp.item(1, 'known');
update public.sources set active = false where id = pg_temp.src(5);
select pg_temp.read('t/9', 'Gone', pg_temp.art(5, 5, true, 'paused'));
select is(pg_temp.item(5, 'paused'), null, 'a paused outlet''s article is not stored');
update public.sources set active = true where id = pg_temp.src(5);

-- matching
insert into public.topic_vectors (item_id, model, section_index, vector)
select id, public.topic_shown_model(), -1, array_fill(0.1::real, array[384]) from public.items;
select results_eq($$select name, open, jsonb_array_length(items) from public.trend_match_work(public.topic_shown_model())$$,
  $$values ('Storm', true, 6)$$, 'the topics worker gets each trend''s articles that have a vector');
select pg_temp.match('t/1', null, pg_temp.item(1), pg_temp.item(2), pg_temp.item(3), pg_temp.item(4), pg_temp.item(5));
select results_eq($$select outlets::int, topics from public.trends where key = 't/1'$$, $$values (5, array['17000000'])$$, 'a match counts its outlets');
select is((select matches from public.trend_items where item_id = pg_temp.item(6)), false, 'an article that does not match is marked');
select is((select open from public.trend_match_work(public.topic_shown_model())), false, 'nothing is left to match');
select public.save_trend_matches(jsonb_build_array(jsonb_build_object('trend_id', pg_temp.trend('t/1'), 'named_at', now() - interval '1 day',
  'seen', '[]'::jsonb, 'matching', '[]'::jsonb, 'topics', '[]'::jsonb)));
select is((select outlets::int from public.trends where key = 't/1'), 5, 'a match made for an earlier name is dropped');

-- what a reader gets
select pg_temp.sign_in('a2');
select results_eq($$select name, outlets, cardinality(item_ids), jsonb_array_length(entries) from public.feed_trends()$$,
  $$values ('Storm', 5, 5, 5)$$, 'a news trend is served');
select is((select item_ids from public.feed_trends()),
  array[pg_temp.item(4), pg_temp.item(3), pg_temp.item(5), pg_temp.item(2), pg_temp.item(1)], 'followed outlets come first, each newest first');
select is((select entries -> 0 ->> 'id' from public.feed_trends()), pg_temp.item(4)::text, 'the articles in full are in the same order');
select is((select newest from public.feed_trends()), (select max(rank_time) from public.item_ranks where item_id in (select unnest(item_ids) from public.feed_trends())), 'a trend is placed by its newest article');
insert into public.reader_hidden_items (owner_id, item_id) values ('14100000-0000-4000-8000-0000000000a2', pg_temp.item(4));
select is((select cardinality(item_ids) from public.feed_trends()), 4, 'a hidden article is left out');
delete from public.reader_hidden_items;
insert into public.items (platform, external_id, url, title, source_id, first_seen_at, feed_time)
values ('news', 'https://o3.test/more', 'https://o3.test/more', 'More', pg_temp.src(3), now(), now() - interval '90 minutes'),
  ('news', 'https://o6.test/more', 'https://o6.test/more', 'More', pg_temp.src(6), now(), now() - interval '90 minutes');
insert into public.story_groups (id, model, model_version, first_time) values ('14130000-0000-4000-8000-000000000001', public.topic_shown_model(), 'v', now());
insert into public.story_group_items (group_id, item_id, model, similarity)
select '14130000-0000-4000-8000-000000000001', i, public.topic_shown_model(), 0.9 from unnest(array[pg_temp.item(1), pg_temp.item(3, 'more'), pg_temp.item(6, 'more')]) i;
select is((select item_ids from public.feed_trends()),
  array[pg_temp.item(4), pg_temp.item(3), pg_temp.item(3, 'more'), pg_temp.item(5), pg_temp.item(2), pg_temp.item(1)],
  'a story folded with one of them comes along when its outlet is followed');
insert into public.story_group_fixes (owner_id, group_id, item_id) values ('14100000-0000-4000-8000-0000000000a2', '14130000-0000-4000-8000-000000000001', pg_temp.item(1));
select is((select cardinality(item_ids) from public.feed_trends()), 5, 'but not after the reader said it is another story');
delete from public.story_groups;
select results_eq($$select name, jsonb_array_length(entries) from public.trend_entries(pg_temp.trend('t/1'))$$, $$values ('Storm', 5)$$, 'the full list has every article');
select is((select entries -> 2 ->> 'hidden' from public.trend_entries(pg_temp.trend('t/1'))), 'true', 'an outlet the reader does not follow is marked');
select is((select count(*)::int from public.trend_entries(gen_random_uuid())), 0, 'an unknown trend has no list');
select pg_temp.sign_in('a3');
select is((select count(*)::int from public.feed_trends()), 0, 'a reader who follows no outlets gets no trends');
select pg_temp.sign_in('a2');

-- two trends about one story
select pg_temp.read('t/2', 'Rain', pg_temp.art(1, 50), pg_temp.art(2, 40), pg_temp.art(3, 30));
select pg_temp.match('t/2', pg_temp.trend('t/1'), pg_temp.item(1), pg_temp.item(2), pg_temp.item(3));
select results_eq($$select name from public.feed_trends()$$, $$values ('Storm')$$, 'only one of two trends about a story is served');
update public.trends set ended_at = now() where key = 't/1';
select results_eq($$select name from public.feed_trends()$$, $$values ('Rain')$$, 'the other takes its place when it ends');
update public.trends set ended_at = null where key = 't/1';
select pg_temp.match('t/2', null, pg_temp.item(1), pg_temp.item(2));
select results_eq($$select name from public.feed_trends()$$, $$values ('Storm')$$, 'two outlets are not enough');

-- renames, misses and the end
select public.record_trends(jsonb_build_array(jsonb_build_object('key', 't/1', 'name', 'Flood', 'articles', jsonb_build_array(pg_temp.art(1, 50)))), now() + interval '10 minutes');
select results_eq($$select name, named_at, outlets::int, topics from public.trends where key = 't/1' and name = 'Flood'$$,
  $$values ('Flood', now() + interval '10 minutes', 0, '{}'::text[])$$, 'a renamed trend starts again');
select is((select count(*)::int from public.trend_items where trend_id = (select id from public.trends where key = 't/1' and name = 'Flood') and matches is null), 1, 'with the new read''s articles, not matched yet');
select public.miss_trends(array['t/1', 't/9'], now() + interval '10 minutes');
select results_eq($$select missed::int, ended_at from public.trends where key = 't/2'$$, $$values (1, null::timestamptz)$$, 'missing once does not end a trend');
select public.miss_trends(array['t/1', 't/9'], now() + interval '20 minutes');
select isnt((select ended_at from public.trends where key = 't/2'), null, 'missing twice does');
select public.miss_trends(array['t/1', 't/9'], now() + interval '65 minutes');
select isnt((select ended_at from public.trends where key = 't/9'), null, 'so does an hour without a read');
select is((select ended_at from public.trends where key = 't/1' and name = 'Flood'), null, 'a trend read 55 minutes ago goes on');
select pg_temp.read('t/2', 'Rain', pg_temp.art(1, 50));
select results_eq($$select missed::int, ended_at from public.trends where key = 't/2'$$, $$values (0, null::timestamptz)$$, 'a trend can come back');

-- new outlets
create function pg_temp.site(p_host text, p_name text, p_bluesky boolean, p_wikidata boolean, p_english boolean default true, p_clash text default null, p_did text default null)
returns text language sql as $$
  select public.record_found_site(jsonb_build_object('host', p_host, 'name', p_name, 'did', coalesce(p_did, 'did:plc:' || replace(p_host, '.', '')),
    'bluesky_verified', p_bluesky, 'wikidata_news', p_wikidata, 'english', p_english, 'clash', p_clash))
$$;
select is(pg_temp.site('ledger.test', 'Harbor Ledger', true, true), 'added', 'a site both confirm is added');
select results_eq($$select s.slug, s.name, s.homepage_url::text, s.domain, s.active, a.handle::text, a.evidence::text, a.active from public.sources s join public.source_accounts a on a.source_id = s.id where s.domain = 'ledger.test'$$,
  $$values ('harbor-ledger', 'Harbor Ledger', 'https://ledger.test', 'ledger.test', true, 'ledger.test', 'domain_handle', true)$$, 'as an outlet with its account');
select is((select count(*)::int from public.reader_sources r join public.sources s on s.id = r.source_id where s.domain = 'ledger.test'), 0, 'that nobody follows');
select is(pg_temp.site('ledger.test', 'Harbor Ledger', true, true), 'known', 'once');
select is(pg_temp.site('one.test', 'One', true, false), 'waiting', 'a site only Bluesky confirms waits');
select is(pg_temp.site('two.test', 'Two', false, true), 'waiting', 'a site only Wikidata confirms waits');
select is(pg_temp.site('none.test', 'None', false, false), 'skipped', 'a site neither confirms is skipped');
select is(pg_temp.site('diario.test', 'Diario', true, true, false), 'skipped', 'a site in another language is skipped');
select is(pg_temp.site('copy.test', 'Outlet 1', true, true), 'waiting', 'a site with an outlet''s name waits');
select is((select clash from public.found_sites where host = 'copy.test'), 'The Outlet 1', 'and says which');
select is(pg_temp.site('europe.test', 'Europe', true, true, true, 'The Outlet 2'), 'waiting', 'so does one with an outlet''s Wikidata entry');
select is(pg_temp.site('alias.test', 'Alias', true, true, true, null, 'did:plc:o3'), 'waiting', 'and one whose account belongs to an outlet');
select is((select clash from public.found_sites where host = 'alias.test'), 'The Outlet 3', 'which it names');
select is((select count(*)::int from public.sources where domain in ('copy.test', 'europe.test', 'alias.test')), 0, 'none of them became an outlet');
select results_eq($$select public.found_sites_known(array['www2.o1.test', 'o1.test', 'none.test', 'one.test', 'new.test'])$$, $$values ('www2.o1.test'), ('o1.test'), ('none.test'), ('one.test')$$, 'sites that are settled need no check');
select is((select count(*)::int from public.found_sites_known(array['none.test', 'one.test'], now() + interval '31 days')), 1, 'a skipped site is checked again after 30 days');
select is(public.found_site_room(), 19, 'one of today''s 20 is used');
insert into public.found_sites (host, state, added_at) select 'x' || n || '.test', 'added', now() from generate_series(1, 19) n;
select is(pg_temp.site('late.test', 'Late', true, true), 'later', 'the 21st waits for another day');
select is((select count(*)::int from public.found_sites where host = 'late.test'), 0, 'and is found again then');
delete from public.found_sites where host like 'x%.test';
select is(pg_temp.site('second.test', 'Harbor: Ledger!', true, true), 'waiting', 'punctuation does not make a new name');
delete from public.sources where domain = 'ledger.test';
select results_eq($$select state::text, source_id from public.found_sites where host = 'ledger.test'$$, $$values ('dismissed', null::uuid)$$, 'a removed outlet is dismissed');
select is(pg_temp.site('ledger.test', 'Harbor Ledger', true, true), 'known', 'and does not come back');
delete from public.sources where id = pg_temp.src(6);
select is((select state::text from public.found_sites where host = 'o6.test'), 'dismissed', 'nor does one an administrator had added');
insert into public.sources (slug, name, homepage_url, domain, paywalled) values ('one', 'One', 'https://one.test', 'one.test', false);
delete from public.sources where slug = 'one';
select is((select state::text from public.found_sites where host = 'one.test'), 'waiting', 'an outlet taken back before it had an account still waits');

-- health
select is((select count(*)::int from public.trend_outage()), 0, 'before the first pass there is no outage');
select is(public.record_trend_pass(true, null, null, 'h1'), null, 'a working pass');
select is((select count(*)::int from public.trend_outage()), 0, 'is no outage');
select is(public.record_trend_pass(false, 'other', 'Timed out', null, now() + interval '10 minutes'), 'Timed out', 'a failed pass');
select results_eq($$select since, error, kind from public.trend_outage(now() + interval '10 minutes')$$, $$values (now() + interval '10 minutes', 'Timed out', 'other')$$, 'is one');
insert into public.reader_alerts (owner_id, alerts_on) values ('14100000-0000-4000-8000-0000000000a1', true), ('14100000-0000-4000-8000-0000000000a2', true);
insert into public.alert_devices (owner_id, device_key, platform, endpoint) values
  ('14100000-0000-4000-8000-0000000000a1', '14140000-0000-4000-8000-000000000001', 'desktop', null),
  ('14100000-0000-4000-8000-0000000000a2', '14140000-0000-4000-8000-000000000002', 'desktop', null);
select is((select count(*)::int from public.admin_alerts_due(now() + interval '10 minutes')), 0, 'nobody is told at once');
select results_eq($$select public.admin_alerts_due(now() + interval '30 minutes')$$, $$values ('14100000-0000-4000-8000-0000000000a1'::uuid)$$, 'administrators are after 30 minutes');
select public.admin_alert_sent(now() + interval '30 minutes');
select is((select count(*)::int from public.admin_alerts_due(now() + interval '50 minutes')), 0, 'once');
select public.record_trend_pass(false, 'other', 'Timed out', null, now() + interval '40 minutes');
select is((select since from public.trend_outage(now() + interval '40 minutes')), now() + interval '10 minutes', 'an outage goes on from its first failure');
select public.save_trend_matches('[]', now() + interval '50 minutes');
select is(public.record_trend_pass(true, null, null, 'h2', now() + interval '50 minutes'), null, 'it ends with a working pass');
select is((select count(*)::int from public.trend_outage(now() + interval '50 minutes')), 0, 'and is no longer shown');
select public.record_trend_pass(false, 'gone', 'No such method', null, now() + interval '60 minutes');
select is((select count(*)::int from public.admin_alerts_due(now() + interval '60 minutes')), 1, 'a removed list is told at once, and a new outage again');
update public.reader_alerts set alerts_on = false;
select is((select count(*)::int from public.admin_alerts_due(now() + interval '60 minutes')), 0, 'not to an administrator with alerts off');
select public.save_trend_matches('[]', now() + interval '170 minutes');
select is(public.record_trend_pass(true, null, null, 'h2', now() + interval '170 minutes'), 'Bluesky''s list of trends has not changed for 2 hours', 'a list that stands still is a failure');
select is(public.record_trend_pass(true, null, null, 'h3', now() + interval '180 minutes'), null, 'until it moves');
select is((select kind from public.trend_outage(now() + interval '211 minutes')), null, 'a job that stopped has no kind');
select is((select since from public.trend_outage(now() + interval '211 minutes')), now() + interval '180 minutes', 'and is failing since it last worked');
update public.trends set read_at = now() + interval '230 minutes', ended_at = null, missed = 0 where key = 't/2';
select is(public.record_trend_pass(true, null, null, 'h4', now() + interval '230 minutes'), 'The topics job has not matched trending articles for 45 minutes', 'articles nobody matches are a failure');

-- Admin
select throws_ok(q, '42501', null, q) from unnest(array[$$select public.admin_trend_health()$$, $$select public.admin_found_sites()$$,
  $$select public.admin_dismiss_found_site(gen_random_uuid())$$, $$select public.admin_sources()$$]) q;
select pg_temp.sign_in('a1');
select results_eq($$select error, error_id from public.admin_trend_health()$$, $$values ('The topics job has not matched trending articles for 45 minutes', null::uuid)$$, 'Admin says what is wrong');
select results_eq($$select host from public.admin_found_sites() order by host$$, $$values ('alias.test'), ('copy.test'), ('europe.test'), ('one.test'), ('second.test'), ('two.test')$$, 'Admin lists the sites that wait');
select lives_ok($$select public.admin_dismiss_found_site((select id from public.found_sites where host = 'two.test'))$$, 'one can be dismissed');
select throws_ok($$select public.admin_dismiss_found_site((select id from public.found_sites where host = 'two.test'))$$, 'P0002', null, 'once');
insert into public.sources (slug, name, homepage_url, domain, paywalled) values ('one', 'One', 'https://one.test', 'one.test', false);
select is((select count(*)::int from public.admin_found_sites() where host = 'one.test'), 0, 'a site an administrator added no longer waits');
select is(pg_temp.site('auto.test', 'Auto', true, true), 'added', 'another joins by itself');
select results_eq($$select name from public.admin_sources() where added_automatically$$, $$values ('Auto')$$, 'and Admin says so');
select * from finish();
rollback;
