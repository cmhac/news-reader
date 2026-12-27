begin;
select plan(116);
-- Spec 124: domain rules, suggested domains and stories people share on Bluesky.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('12400000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin124@example.test'),
  ('12400000-0000-4000-8000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'reader124@example.test');
insert into public.admins (user_id) values ('12400000-0000-4000-8000-0000000000a1');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled) values
  ('12410000-0000-4000-8000-000000000001', 'one', 'Outlet One', 'https://one.test', 'www.One.test', false),
  ('12410000-0000-4000-8000-000000000002', 'two', 'Outlet Two', 'https://two.test', 'two.test', false),
  ('12410000-0000-4000-8000-000000000003', 'three', 'Outlet Three', 'https://three.test', 'three.test', false);
insert into public.source_accounts (id, source_id, did, handle, evidence, checked_at) values
  ('12420000-0000-4000-8000-000000000001', '12410000-0000-4000-8000-000000000001', 'did:plc:one', 'one.test', 'domain_handle', now()),
  ('12420000-0000-4000-8000-000000000002', '12410000-0000-4000-8000-000000000002', 'did:plc:two', 'two.test', 'domain_handle', now());

create function pg_temp.sign_in(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
end $$;
-- One share: who (a number), which story, how many minutes ago, its headline, summary and picture.
create function pg_temp.share(
  p_source int, p_who int, p_story text, p_ago int, p_title text default 'Council passes budget',
  p_cid text default null, p_description text default null
) returns void language sql as $$
  select public.record_shares(jsonb_build_array(jsonb_build_object(
    'source_id', '12410000-0000-4000-8000-00000000000' || p_source,
    'url', 'https://outlet.test/' || p_story, 'story_date', (now() at time zone 'UTC')::date,
    'sharer', lpad(to_hex(p_who), 64, '0'), 'shared_at', now() - make_interval(mins => p_ago),
    'title', p_title, 'title_key', lower(p_title), 'description', p_description, 'cid', p_cid)));
$$;
create function pg_temp.story(p_story text) returns uuid language sql as $$
  select id from public.shared_stories where url = 'https://outlet.test/' || p_story;
$$;

-- closed to readers
select ok(c.relrowsecurity, c.relname || ' has row-level security') from pg_class c
where c.oid in ('public.source_domains'::regclass, 'public.source_settings'::regclass, 'public.source_link_counts'::regclass,
  'public.ignored_domains'::regclass, 'public.shared_stories'::regclass, 'public.story_sharers'::regclass,
  'public.story_pictures'::regclass, 'public.item_routes'::regclass, 'public.shared_reads'::regclass) order by c.relname;
select is((select count(*)::int from information_schema.role_table_grants
  where table_schema = 'public' and grantee in ('anon', 'authenticated') and table_name in ('source_domains', 'source_settings',
    'source_link_counts', 'ignored_domains', 'shared_stories', 'story_sharers', 'story_pictures', 'item_routes', 'shared_reads')),
  0, 'readers have no access to any of them');
select is((select count(*)::int from pg_proc p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('count_source_links', 'record_shares', 'settle_shares', 'posted_by_outlet', 'ready_stories', 'add_shared_stories',
    'prune_shares', 'domain_suggestions', 'add_clear_domains', 'require_admin_source', 'parse_address', 'keep_main_domain')
  and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))),
  0, 'readers can''t call the news job''s functions');
select hasnt_column('public', 'story_pictures', 'did', 'a picture is never kept with whose it was');

-- the main domain and the settings row
select results_eq($$select host::text, section::text, belongs, added_by::text from public.source_domains
  where source_id = '12410000-0000-4000-8000-000000000001'$$, $$values ('one.test', '', true, 'main')$$,
  'a new outlet has its main domain as a rule');
select results_eq($$select keep_other_sites, share_minimum::int from public.source_settings
  where source_id = '12410000-0000-4000-8000-000000000001'$$, $$values (false, 3)$$,
  'a new outlet starts with a minimum of 3');
update public.sources set domain = 'one-new.test' where slug = 'one';
select results_eq($$select host::text from public.source_domains where source_id = '12410000-0000-4000-8000-000000000001'$$,
  $$values ('one-new.test')$$, 'a changed domain replaces the main rule');
select throws_ok($$update public.sources set domain = 'two.test' where slug = 'one'$$, '23505', null, 'a main domain can''t be another outlet''s');
update public.sources set domain = 'one.test' where slug = 'one';
select throws_ok($$insert into public.source_domains (source_id, host) values ('12410000-0000-4000-8000-000000000001', 'two.test')$$,
  '23505', null, 'an address belongs to one outlet');
select throws_ok($$insert into public.source_domains (source_id, host) values ('12410000-0000-4000-8000-000000000001', 'www.x.test')$$,
  '23514', null, 'a rule has no www.');
select throws_ok($$insert into public.source_domains (source_id, host, section) values ('12410000-0000-4000-8000-000000000001', 'x.test', '/a/')$$,
  '23514', null, 'a section has no slash at the end');
select throws_ok($$insert into public.source_domains (source_id, host, section) values ('12410000-0000-4000-8000-000000000001', 'x.test', '/A')$$,
  '23514', null, 'a section is in lower case');
select throws_ok($$update public.source_settings set share_minimum = 1$$, '23514', null, 'the minimum is one of the five offered');

-- Admin is for administrators
select pg_temp.sign_in('12400000-0000-4000-8000-0000000000a2');
select throws_ok(q, '42501', null, q) from unnest(array[
  $$select public.admin_source_domains('12410000-0000-4000-8000-000000000001')$$,
  $$select public.admin_add_domain('12410000-0000-4000-8000-000000000001', 'x.test')$$,
  $$select public.admin_remove_domain('12410000-0000-4000-8000-000000000001')$$,
  $$select public.admin_set_keep_other_sites('12410000-0000-4000-8000-000000000001', true)$$,
  $$select public.admin_domain_suggestions('12410000-0000-4000-8000-000000000001')$$,
  $$select public.admin_ignore_domain('12410000-0000-4000-8000-000000000001', 'x.test')$$,
  $$select public.admin_set_share_minimum('12410000-0000-4000-8000-000000000001', 3)$$,
  $$select public.admin_shared_counts('12410000-0000-4000-8000-000000000001')$$,
  $$select public.admin_shared_stories('12410000-0000-4000-8000-000000000001')$$,
  $$select public.admin_remove_shared_story('12410000-0000-4000-8000-000000000001')$$,
  $$select public.admin_shared_reading()$$,
  $$select public.admin_run_shares('12410000-0000-4000-8000-000000000001')$$,
  $$select public.admin_sources()$$]) as q;
select pg_temp.sign_in('12400000-0000-4000-8000-0000000000a1');

-- domains in Admin
select throws_ok($$select public.admin_source_domains('12410000-0000-4000-8000-0000000000ff')$$, 'P0002', null, 'an outlet that is gone is refused');
select lives_ok($$select public.admin_add_domain('12410000-0000-4000-8000-000000000001', ' https://www.Two.test/Athletic/?ref=x ')$$,
  'a section of another outlet''s site can be added from a pasted address');
select lives_ok($$select public.admin_add_domain('12410000-0000-4000-8000-000000000001', 'one.test/ads', false)$$, 'an address can be left out');
select results_eq($$select host, section, belongs, added_by from public.admin_source_domains('12410000-0000-4000-8000-000000000001')$$,
  $$values ('one.test', '', true, 'main'), ('two.test', '/athletic', true, 'admin'), ('one.test', '/ads', false, 'admin')$$,
  'the list has the main domain first and left-out addresses last');
select is((select count(*)::int from public.source_accounts where reread_requested_at is not null), 1, 'the outlet''s past week is read again after an address is added');
select throws_ok($$select public.admin_add_domain('12410000-0000-4000-8000-000000000003', 'two.test/athletic')$$, '23505',
  'two.test/athletic already belongs to Outlet One', 'a taken address names its owner');
select throws_ok($$select public.admin_add_domain('12410000-0000-4000-8000-000000000001', 'two.test/athletic')$$, '23505',
  'two.test/athletic is already in this list', 'an address is listed once');
select throws_ok($$select public.admin_add_domain('12410000-0000-4000-8000-000000000001', 'not an address')$$, '22023', null, 'words are not an address');
select throws_ok($$select public.admin_add_domain('12410000-0000-4000-8000-000000000001', '')$$, '22023', null, 'nothing is not an address');
select throws_ok($$select public.admin_remove_domain((select id from public.source_domains where host = 'one.test' and section = ''))$$,
  '22023', null, 'the main domain can''t be removed');
select lives_ok($$select public.admin_remove_domain((select id from public.source_domains where section = '/ads'))$$, 'another one can');
select throws_ok($$select public.admin_remove_domain('12410000-0000-4000-8000-0000000000ff')$$, 'P0002', null, 'a rule that is gone is refused');
select public.admin_set_keep_other_sites('12410000-0000-4000-8000-000000000002', true);
select ok((select keep_other_sites from public.source_settings where source_id = '12410000-0000-4000-8000-000000000002'), 'stories on other sites can be kept');

-- suggestions
select public.count_source_links(jsonb_build_array(
  jsonb_build_object('source_id', '12410000-0000-4000-8000-000000000003', 'day', (now() at time zone 'UTC')::date, 'host', h, 'section', s, 'posts', p)))
from (values ('', '', 40), ('two.test', '/athletic', 9), ('two.test', '/opinion', 9), ('mag.test', '/', 0), ('mag.test', '/issues', 6),
  ('mag.test', '/people', 4), ('desk.test', '/reports', 5), ('rare.test', '', 2), ('nyti.ms', '', 8), ('small.test', '', 3)) as v(h, s, p) where p > 0;
select results_eq($$select * from public.admin_domain_suggestions('12410000-0000-4000-8000-000000000003')$$,
  $$values ('mag.test', '', 10::bigint, 86::bigint), ('desk.test', '/reports', 5::bigint, 86::bigint)$$,
  'only unknown addresses with 3 posts and 5% of links, and one shared section, are suggested');
select public.count_source_links(jsonb_build_array(jsonb_build_object('source_id', '12410000-0000-4000-8000-000000000003',
  'day', (now() at time zone 'UTC')::date, 'host', 'desk.test', 'section', '/reports', 'posts', 1)));
select is((select posts from public.source_link_counts where host = 'desk.test'), 6, 'counts of a day add up');
select public.admin_ignore_domain('12410000-0000-4000-8000-000000000003', 'desk.test/reports');
select public.admin_add_domain('12410000-0000-4000-8000-000000000003', 'mag.test', true, true);
select is_empty($$select * from public.admin_domain_suggestions('12410000-0000-4000-8000-000000000003')$$, 'ignored and accepted ones are not suggested again');
select is((select added_by::text from public.source_domains where host = 'mag.test'), 'suggestion', 'an accepted suggestion says so');
select results_eq($$select short_links, keep_other_sites, share_minimum, suggestion_count from public.admin_sources() where slug = 'three'$$,
  $$values ('{}'::text[], false, 3, 0::bigint)$$, 'the outlet list carries the settings and the number of suggestions');
select public.count_source_links(jsonb_build_array(
  jsonb_build_object('source_id', '12410000-0000-4000-8000-000000000001', 'day', (now() at time zone 'UTC')::date, 'host', h, 'section', s, 'posts', p)))
from (values ('', '', 3), ('two.test', '/science', 9), ('two.test', '/opinion', 4)) as v(h, s, p);
select results_eq($$select * from public.admin_domain_suggestions('12410000-0000-4000-8000-000000000001')$$,
  $$values ('two.test', '/science', 9::bigint, 16::bigint)$$, 'the section of another outlet''s site that most links go to is suggested');
select public.admin_add_domain('12410000-0000-4000-8000-000000000003', 'two.test/science');
select is_empty($$select * from public.admin_domain_suggestions('12410000-0000-4000-8000-000000000001')$$, 'not once another outlet has that section');
select public.admin_remove_domain((select id from public.source_domains where section = '/science' and source_id = '12410000-0000-4000-8000-000000000003'));
select ok(exists (select 1 from public.ignored_domains where host = 'two.test' and section = '/science'), 'an address that was taken out is not suggested again');

-- domains added by themselves
insert into public.sources (id, slug, name, homepage_url, domain, paywalled, active)
select ('12420000-0000-4000-8000-00000000000' || n)::uuid, slug, name, 'https://' || domain, domain, false, slug <> 'clear-paused'
from (values (1, 'clear', 'The Clear Post', 'clear.test'), (2, 'clear-b', 'Clear B', 'clear-b.test'),
  (3, 'clear-links', 'Clear Links', 'clear-links.test'), (4, 'clear-paused', 'Clear Paused', 'clear-paused.test'),
  (5, 'clear-new', 'Clear New', 'clear-new.test')) as v(n, slug, name, domain);
update public.source_settings set keep_other_sites = true where source_id = '12420000-0000-4000-8000-000000000003';
insert into public.source_accounts (source_id, did, handle, evidence, checked_at, links_counted_at)
values ('12420000-0000-4000-8000-000000000001', 'did:plc:clear1', 'clear.test', 'domain_handle', now(), now()),
  ('12420000-0000-4000-8000-000000000005', 'did:plc:clear5', 'clear-new.test', 'domain_handle', now(), null);
select public.count_source_links(jsonb_agg(jsonb_build_object('source_id', ('12420000-0000-4000-8000-00000000000' || n)::uuid,
  'day', (now() at time zone 'UTC')::date, 'host', h, 'section', s, 'posts', p)))
from (values (1, 'own.test', '/a', 12), (1, 'own.test', '/b', 9), (1, 'video.test', '', 21), (1, 'sister.test', '', 6),
  (1, 'clear-post.pages.test', '/p', 21), (1, 'writer.pages.test', '/p', 21), (2, 'both.test', '', 5), (1, 'both.test', '', 11),
  (2, 'few.test', '', 4), (3, 'found.test', '', 9), (4, 'paused.test', '', 9), (5, 'early.test', '', 9)) as v(n, h, s, p);
create temp table added as select * from public.add_clear_domains(array['video.test', 'pages.test'], array['pages.test']);
select results_eq($$select outlet, address from added order by address$$,
  $$values ('clear', 'clear-post.pages.test/p'), ('clear', 'own.test')$$,
  'a site in 5 posts and a fifth of the links is added, and the outlet''s own name on a publishing platform');
select ok(not exists (select 1 from added where address like 'video.test%'), 'a common platform waits');
select ok(not exists (select 1 from added where address like 'writer.%'), 'someone else''s name on a publishing platform waits');
select ok(not exists (select 1 from added where address = 'sister.test'), 'a site in fewer than a fifth of the links waits');
select ok(not exists (select 1 from added where address = 'both.test'), 'a site two outlets link to waits');
select ok(not exists (select 1 from added where address = 'few.test'), 'a site in 4 posts waits');
select ok(not exists (select 1 from added where outlet = 'clear-links'), 'an outlet that keeps links to other sites gets none');
select ok(not exists (select 1 from added where outlet = 'clear-paused'), 'nor does a paused one');
select ok(not exists (select 1 from added where outlet = 'clear-new'), 'nor one whose past month isn''t counted yet');
select results_eq($$select host from public.admin_domain_suggestions('12420000-0000-4000-8000-000000000001') order by host$$,
  $$values ('both.test'), ('sister.test'), ('video.test'), ('writer.pages.test')$$, 'what waits stays suggested');
select is((select added_by::text from public.source_domains where host = 'own.test'), 'automatic', 'an added site says so');
select isnt((select reread_requested_at from public.source_accounts where did = 'did:plc:clear1'), null, 'and the past week is read again');
select is_empty($$select * from public.add_clear_domains(array['video.test', 'pages.test'], array['pages.test'])$$, 'a second run adds nothing');
select public.admin_remove_domain((select id from public.source_domains where host = 'own.test'));
select is_empty($$select * from public.add_clear_domains(array['video.test', 'pages.test'], array['pages.test'])$$, 'one an administrator took out doesn''t come back');
select lives_ok($$insert into public.sources (slug, name, homepage_url, domain, paywalled) values ('clear-pages', 'Clear Pages', 'https://clear-post.pages.test', 'clear-post.pages.test', false)$$,
  'a site added by itself doesn''t stop an outlet with that main domain');
select is((select count(*)::int from public.source_domains where host = 'clear-post.pages.test'), 1, 'which takes it over');

-- the number of people is the only choice
select throws_ok($$select public.admin_set_share_minimum('12410000-0000-4000-8000-000000000001', 7)$$, '22023', null, 'the minimum is one of those offered');
select throws_ok($$select public.admin_set_share_minimum('12410000-0000-4000-8000-000000000001', null)$$, '22023', null, 'and never empty');
select is((select needed_since from public.admin_shared_reading()), null, 'nobody is told reading is late before the first try');
insert into public.shared_reads (started_at, finished_at, ok, error_message) values
  (now() - interval '3 hours', now() - interval '3 hours', false, 'SHARER_KEY is not set');
select results_eq('select needed_since, last_ok_at from public.admin_shared_reading()',
  $$values (now() - interval '3 hours', null::timestamptz)$$, 'a first try that failed counts from then');

-- counting people, with nothing to turn on first
select pg_temp.share(1, 1, 'a', 60, 'Council passes budget', 'bafkreipicturea');
select pg_temp.share(1, 1, 'a', 50, 'Council passes budget', 'bafkreipictureb');
select is((select count(*)::int from public.story_sharers), 1, 'a person counts once a story');
select is((select people from public.story_pictures where cid = 'bafkreipicturea'), 1, 'a picture counts with a new person');
select is_empty($$select 1 from public.story_pictures where cid = 'bafkreipictureb'$$, 'and not with the same one again');
select pg_temp.share(1, 2, 'a', 70, 'Budget passes', 'bafkreipictureb', 'A sum.');
select pg_temp.share(1, 3, 'a', 40, 'Council passes budget', 'bafkreipictureb', 'The summary.');
select is((select first_shared_at from public.shared_stories), now() - interval '70 minutes', 'the first share is the earliest');
select public.admin_set_share_minimum('12410000-0000-4000-8000-000000000001', 4);
select is_empty('select * from public.ready_stories()', 'a story waits until enough people share it');
select results_eq('select people, title, description from public.shared_stories', $$values (3, 'Council passes budget', 'The summary.')$$,
  'the headline two people agree on is used, with its summary');
select results_eq($$select minimum, stories from public.admin_shared_counts('12410000-0000-4000-8000-000000000001')$$,
  $$values (2, 1::bigint), (3, 1::bigint), (4, 0::bigint), (5, 0::bigint), (10, 0::bigint)$$, 'Admin counts stories at each minimum');
select is_empty($$select * from public.admin_shared_stories('12410000-0000-4000-8000-000000000001')$$, 'Admin lists only what was added');

-- no agreed headline, too old, an account that shares everything
select pg_temp.share(1, n, 'b', 30, 'Headline ' || n) from generate_series(1, 4) n;
select pg_temp.share(1, n, 'old', 30) from generate_series(1, 4) n;
update public.shared_stories set story_date = (now() at time zone 'UTC')::date - 3 where id = pg_temp.story('old');
select pg_temp.share(1, 99, 'flood' || n, 0) from generate_series(1, 31) n;
select pg_temp.share(1, n, 'flood1', 0) from generate_series(1, 2) n;

-- a lower number adds the story at the next pass, at the time of its first share
select public.admin_set_share_minimum('12410000-0000-4000-8000-000000000001', 3);
select results_eq('select story_id, cids from public.ready_stories()',
  $$values (pg_temp.story('a'), array['bafkreipictureb', 'bafkreipicturea'])$$,
  'only the story with enough people, one headline and a fresh date is ready, its commonest picture first');
select is((select people from public.shared_stories where id = pg_temp.story('flood1')), 2, 'an account that shares over 30 stories in a day counts for none');
select results_eq($$select item_created from public.add_shared_stories(jsonb_build_array(jsonb_build_object('story_id', pg_temp.story('a'), 'image_url', null)))$$,
  $$values (true)$$, 'it is added');
select results_eq($$select i.title, i.description, i.image_url::text, i.feed_time, r.route::text from public.items i join public.item_routes r on r.item_id = i.id$$,
  $$values ('Council passes budget', 'The summary.', null::text, now() - interval '70 minutes', 'shares')$$, 'with the time of its first share and its route');
select results_eq('select story_id from public.ready_stories()', $$values (pg_temp.story('a'))$$, 'a story without a picture still asks for one');
select results_eq($$select item_created from public.add_shared_stories(jsonb_build_array(jsonb_build_object('story_id', pg_temp.story('a'), 'image_url', 'https://img.test/a')))$$,
  $$values (false)$$, 'adding it again only fills the picture');
select is((select image_url from public.items), 'https://img.test/a', 'the picture is filled');
select is_empty('select * from public.ready_stories()', 'then nothing is asked for');
select pg_temp.share(1, 9, 'a', 600);
select is((select first_shared_at from public.shared_stories where id = pg_temp.story('a')), now() - interval '70 minutes', 'an added story''s time never moves');

-- the outlet's own post takes over
create function pg_temp.post(p_source int, p_story text, p_title text, p_image text) returns table (created boolean, updated boolean) language sql as $$
  select item_created, item_updated from public.ingest_news_posts(jsonb_build_array(jsonb_build_object(
    'source_id', '12410000-0000-4000-8000-00000000000' || p_source, 'account_id', '12420000-0000-4000-8000-00000000000' || p_source,
    'author_did', 'did:plc:one', 'url', 'https://outlet.test/' || p_story, 'title', p_title, 'description', null, 'image_url', p_image,
    'uri', 'at://did:plc:one/app.bsky.feed.post/' || p_story, 'posted_at', now() - interval '5 minutes', 'counts_read_at', now())));
$$;
select results_eq($$select * from pg_temp.post(1, 'a', 'Budget passes 7-2', null)$$, $$values (false, true)$$, 'the outlet''s own post updates the story');
select results_eq('select title, description, image_url::text, feed_time from public.items',
  $$values ('Budget passes 7-2', null::text, 'https://img.test/a', now() - interval '70 minutes')$$,
  'with its own headline and summary; the picture stays when it has none, and the time never moves');
select results_eq($$select created from pg_temp.post(1, 'own', 'Own story', null)$$, $$values (true)$$, 'an official story is added as before');
select is((select r.route::text from public.item_routes r join public.items i on i.id = r.item_id where i.title = 'Own story'), 'account', 'and its route is the account');
select pg_temp.share(1, n, 'own', 3) from generate_series(1, 5) n;
select is_empty('select * from public.ready_stories()', 'shares never add what the outlet posted');
select results_eq($$select minimum, stories from public.admin_shared_counts('12410000-0000-4000-8000-000000000001') where minimum = 5$$,
  $$values (5, 0::bigint)$$, 'and Admin doesn''t count it');

-- removing
select pg_temp.share(1, n, 'c', 20) from generate_series(1, 3) n;
select count(*) from public.ready_stories();
select public.add_shared_stories(jsonb_build_array(jsonb_build_object('story_id', pg_temp.story('c'), 'image_url', 'https://img.test/c')));
select public.admin_set_share_minimum('12410000-0000-4000-8000-000000000001', 10);
select is((select people from public.admin_shared_stories('12410000-0000-4000-8000-000000000001') where id = pg_temp.story('c')), 3, 'a higher number keeps what was added');
select public.admin_set_share_minimum('12410000-0000-4000-8000-000000000001', 3);
select lives_ok($$select public.admin_remove_shared_story(pg_temp.story('c'))$$, 'an added story can be removed');
select is_empty($$select 1 from public.items where url = 'https://outlet.test/c'$$, 'it is gone for every reader');
select is_empty($$select 1 from public.story_sharers where story_id = pg_temp.story('c')$$, 'with who shared it');
select pg_temp.share(1, n, 'c', 10) from generate_series(1, 9) n;
select is_empty('select * from public.ready_stories()', 'shares never bring it back');
select throws_ok($$select public.admin_remove_shared_story(pg_temp.story('c'))$$, 'P0002', null, 'it can''t be removed twice');
select results_eq($$select created from pg_temp.post(1, 'c', 'Back', null)$$, $$values (true)$$, 'the outlet''s own post does');

-- a paused outlet
update public.sources set active = false where slug = 'one';
select pg_temp.share(1, 1, 'paused', 10);
select is(pg_temp.story('paused'), null, 'nothing is counted for a paused outlet');
update public.sources set active = false;
select is((select needed_since from public.admin_shared_reading()), null, 'reading is not needed when every outlet is paused');
update public.sources set active = true;

-- what a pass leaves behind
insert into public.worker_runs (id, service, instance) values ('12430000-0000-4000-8000-000000000001', 'news', 'cron');
insert into public.shared_reads (worker_run_id, started_at, finished_at, ok, posts_read, read_through) values
  ('12430000-0000-4000-8000-000000000001', now() - interval '2 minutes', now() - interval '1 minute', true, 900, now()),
  (null, now() - interval '31 days', now() - interval '31 days', true, 1, now());
select results_eq($$select ok, posts_read, gap_from from public.admin_run_shares('12430000-0000-4000-8000-000000000001')$$,
  $$values (true, 900, null::timestamptz)$$, 'a run shows its reading');
select is((select last_ok_at from public.admin_shared_reading()), now() - interval '1 minute', 'and Admin the last one that worked');

-- nothing about a person outlives 7 days, also when the outlet is paused
update public.sources set active = false where slug = 'one';
select isnt((select count(*)::int from public.story_sharers), 0, 'there are marks to delete');
update public.story_sharers set shared_at = now() - interval '7 days 1 minute';
update public.shared_stories set first_shared_at = now() - interval '7 days 1 minute';
update public.source_link_counts set day = day - 31 where host = 'mag.test';
select public.prune_shares();
select is_empty('select 1 from public.story_sharers', 'marks are deleted after 7 days');
select is_empty('select 1 from public.story_pictures', 'and pictures with them');
select is((select people from public.shared_stories where id = pg_temp.story('b')), 4, 'a story keeps its number');
select is_empty($$select 1 from public.source_link_counts where host = 'mag.test'$$, 'link counts are deleted after 30 days');
select is((select count(*)::int from public.shared_reads), 2, 'and readings after 30 days');
update public.shared_stories set first_shared_at = now() - interval '14 days 1 minute';
select public.prune_shares();
select results_eq('select distinct state::text from public.shared_stories order by 1', $$values ('added'), ('removed')$$,
  'a story still counting is deleted after 14 days; added and removed ones stay');

select * from finish();
rollback;
