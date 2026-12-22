begin;
select plan(58);
-- Spec 113: topic labels, story groups, the shown-model switch, corrections and the worker functions.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'one@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'two@example.test');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000000a1');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled, active) values
  ('10000000-0000-4000-8000-000000000001', 'one', 'Outlet One', 'https://one.test', 'one.test', false, true),
  ('10000000-0000-4000-8000-000000000002', 'two', 'Outlet Two', 'https://two.test', 'two.test', false, true),
  ('10000000-0000-4000-8000-000000000003', 'three', 'Outlet Three', 'https://three.test', 'three.test', false, true);
insert into public.reader_sources (owner_id, source_id) values
  ('00000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-000000000002'),
  ('00000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-000000000003'),
  ('00000000-0000-4000-8000-0000000000b2', '10000000-0000-4000-8000-000000000001');
insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'l@l.test', 'Letter', 'other', 'approved');
-- Three outlets on one story (n1 newest), one unrelated story, one newsletter of reader 1.
insert into public.items (id, platform, external_id, url, title, source_id, published_at) values
  ('30000000-0000-4000-8000-000000000001', 'news', 'n1', 'https://one.test/1', 'Storm hits', '10000000-0000-4000-8000-000000000001', now() - interval '1 hour'),
  ('30000000-0000-4000-8000-000000000002', 'news', 'n2', 'https://two.test/2', 'Storm hits coast', '10000000-0000-4000-8000-000000000002', now() - interval '2 hours'),
  ('30000000-0000-4000-8000-000000000003', 'news', 'n3', 'https://three.test/3', 'Coast storm', '10000000-0000-4000-8000-000000000003', now() - interval '3 hours'),
  ('30000000-0000-4000-8000-000000000004', 'news', 'n4', 'https://one.test/4', 'Game tonight', '10000000-0000-4000-8000-000000000001', now() - interval '4 hours');
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-000000000005', 'newsletter', 'l1', 'https://l.test/1', 'Weekly', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '5 hours');
-- Rank by time alone here, so the newest outlet leads its story.
update public.item_ranks r set rank_time = i.feed_time from public.items i where i.id = r.item_id;

-- Structure ----------------------------------------------------------------------------------
select has_table('public', 'topics', 'topics exists');
select has_table('public', 'item_topics', 'item_topics exists');
select has_table('public', 'item_section_topics', 'item_section_topics exists');
select has_table('public', 'topic_vectors', 'topic_vectors exists');
select has_table('public', 'topic_corrections', 'topic_corrections exists');
select has_table('public', 'story_groups', 'story_groups exists');
select has_table('public', 'story_group_items', 'story_group_items exists');
select has_table('public', 'story_group_sections', 'story_group_sections exists');
select has_table('public', 'story_group_fixes', 'story_group_fixes exists');
select has_table('public', 'topic_settings', 'topic_settings exists');
select ok((select bool_and(relrowsecurity) from pg_class where oid in (
  'public.topics'::regclass, 'public.item_topics'::regclass, 'public.item_section_topics'::regclass,
  'public.topic_vectors'::regclass, 'public.topic_corrections'::regclass, 'public.story_groups'::regclass,
  'public.story_group_items'::regclass, 'public.story_group_sections'::regclass,
  'public.story_group_fixes'::regclass, 'public.topic_settings'::regclass)), 'every new table has RLS');
select is((select count(*) from public.topics), 1061::bigint, 'the topic tree is seeded (1,059 IPTC + 2 own)');
select is((select count(*) from public.topics where level = 1), 17::bigint, '17 top-level topics');
select is((select parent_code from public.topics where code = '20000011'), '10000000', 'fashion moved under lifestyle');
select is((select parent_code from public.topics where code = 'x:gifts_shopping'), '10000000', 'gifts and shopping under lifestyle');
select is(public.topic_ancestors('20000011'), array['10000000', '20000011'], 'topic_ancestors walks to the top');
select is(public.topic_shown_model(), 'distilled'::public.topic_model, 'distilled is shown by default');
select lives_ok($$insert into public.worker_runs (service, instance)
  values ('topics', 'test')$$, 'service_name accepts topics');
select throws_ok($$insert into public.item_topics (item_id, model, status, main_path, model_version)
  values ('30000000-0000-4000-8000-000000000004', 'heavy', 'labelled', '{}', 'v')$$, '23514', null,
  'a labelled row needs a main path');

-- Worker data (service role) -----------------------------------------------------------------
insert into public.item_topics (item_id, model, owner_id, status, main_path, second_path, facets, model_version) values
  ('30000000-0000-4000-8000-000000000001', 'distilled', null, 'labelled', '{06000000,20000418}', null, '{}', 'distilled-1'),
  ('30000000-0000-4000-8000-000000000002', 'distilled', null, 'labelled', '{06000000}', null, '{}', 'distilled-1'),
  ('30000000-0000-4000-8000-000000000003', 'distilled', null, 'labelled', '{17000000}', null, '{}', 'distilled-1'),
  ('30000000-0000-4000-8000-000000000004', 'distilled', null, 'labelled', '{15000000,20000822}', null, '{facet:sport-level:pro}', 'distilled-1'),
  ('30000000-0000-4000-8000-000000000004', 'heavy', null, 'labelled', '{01000000}', null, '{}', 'heavy-1'),
  ('30000000-0000-4000-8000-000000000005', 'distilled', '00000000-0000-4000-8000-0000000000a1', 'labelled', '{10000000,20000011}', '{04000000}', '{}', 'distilled-1');
insert into public.item_section_topics (item_id, model, section_index, owner_id, anchor, main_path, weight) values
  ('30000000-0000-4000-8000-000000000005', 'distilled', 0, '00000000-0000-4000-8000-0000000000a1', 's0', '{10000000,20000011}', 0.7);
insert into public.topic_vectors (item_id, model, vector) values
  ('30000000-0000-4000-8000-000000000001', 'distilled', array_fill(0.1::real, array[8])),
  ('30000000-0000-4000-8000-000000000002', 'distilled', array_fill(0.1::real, array[8]));
insert into public.story_groups (id, model, model_version, first_time) values
  ('60000000-0000-4000-8000-000000000001', 'distilled', 'distilled-1', now() - interval '3 hours');
insert into public.story_group_items (group_id, item_id, model, similarity) values
  ('60000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'distilled', 0.95),
  ('60000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', 'distilled', 0.94),
  ('60000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000003', 'distilled', 0.93);
select throws_ok($$insert into public.story_group_items (group_id, item_id, model, similarity) values
  ('60000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000004', 'distilled', 2)$$,
  '23514', null, 'similarity is bounded');

select is((select count(*)::int from public.topic_work_queue('distilled', 'distilled-1', now() - interval '1 day', 100)),
  0, 'nothing left to label for distilled');
select is((select array_agg(id order by id)::text from public.topic_work_queue('heavy', 'heavy-1', now() - interval '1 day', 100)),
  '{30000000-0000-4000-8000-000000000001,30000000-0000-4000-8000-000000000002,30000000-0000-4000-8000-000000000003,30000000-0000-4000-8000-000000000005}',
  'heavy queue holds the unlabelled items');
select is((select count(*)::int from public.topic_work_queue('heavy', 'heavy-1', now() - interval '1 day', 2)), 2, 'the queue honours its limit');
select is((select count(*)::int from public.topic_recent_news('distilled', now() - interval '1 day')), 2, 'recent news vectors');
select is((select group_id from public.topic_recent_news('distilled', now() - interval '1 day')
  where item_id = '30000000-0000-4000-8000-000000000001'), '60000000-0000-4000-8000-000000000001'::uuid, 'recent news carries its group');

-- Reader 1 -----------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);

select is((select topics from public.feed_items where id = '30000000-0000-4000-8000-000000000004'),
  array['15000000', '20000822', 'facet:sport-level:pro'], 'feed items carry the shown model''s topics');
select is((select topics from public.feed_items where id = '30000000-0000-4000-8000-000000000005'),
  array['10000000', '20000011', '04000000'], 'a newsletter carries its main and second topic');
select is((select story_others from public.feed_items where id = '30000000-0000-4000-8000-000000000001'), 2, 'the lead counts two other outlets');
select is((select story_folded from public.feed_items where id = '30000000-0000-4000-8000-000000000001'), false, 'the newest is the lead');
select is((select story_folded from public.feed_items where id = '30000000-0000-4000-8000-000000000002'), true, 'older members are folded');
select is((select count(*)::int from public.feed_items), 5, 'folding hides no row');
select is((select array_agg(id order by rank_time desc, id desc)::text from public.feed_items),
  (select array_agg(id order by rank_time desc, id desc)::text from public.reader_items where sender_followed),
  'feed order is unchanged by topics and folding');
select is((select items from public.feed_topic_counts() where code = '06000000'), 1, 'a folded story counts once');
select is((select array_agg(code order by code)::text from public.feed_topic_counts()),
  '{04000000,06000000,10000000,15000000}', 'top-level bar codes, second topics included');
select is((select array_agg(code order by code)::text from public.feed_topic_counts('15000000')),
  '{20000822,facet:sport-level:pro}', 'narrower topics and the sports level under Sport');
select is((select count(*)::int from public.feed_topic_counts('06000000')), 1, 'children under Environment');
select is((select count(*)::int from public.item_section_topics), 1, 'reader sees their own sections');
select throws_ok($$select * from public.topic_vectors$$, '42501', null, 'vectors are hidden from readers');
select throws_ok($$select * from public.topic_work_queue('heavy', 'v', now(), 1)$$, '42501', null, 'worker queue refused to readers');
select throws_ok($$select * from public.topic_recent_news('heavy', now())$$, '42501', null, 'worker vectors refused to readers');
select throws_ok($$insert into public.item_topics (item_id, model, status, main_path, model_version)
  values ('30000000-0000-4000-8000-000000000003', 'heavy', 'labelled', '{01000000}', 'v')$$, '42501', null, 'readers cannot write labels');

-- Wrong topic
select throws_ok($$select public.correct_topic('30000000-0000-4000-8000-000000000004', 'nope')$$, '22023', null, 'unknown topic refused');
select lives_ok($$select public.correct_topic('30000000-0000-4000-8000-000000000004', '15000000')$$, 'correct_topic records a fix');
select is((select topics from public.feed_items where id = '30000000-0000-4000-8000-000000000004'),
  array['15000000', 'facet:sport-level:pro'], 'the reader''s pick replaces the label for them');
select is((select (old_main, model_version)::text from public.topic_corrections),
  '("{15000000,20000822}",distilled-1)', 'the correction keeps what the model said');
select lives_ok($$select public.correct_topic('30000000-0000-4000-8000-000000000003', null)$$, 'None of these fit');
select is((select topics from public.feed_items where id = '30000000-0000-4000-8000-000000000003'), '{}'::text[], 'no topic after None of these fit');
select lives_ok($$delete from public.topic_corrections where item_id = '30000000-0000-4000-8000-000000000003'$$, 'undo within 10 minutes');
select is((select topics from public.feed_items where id = '30000000-0000-4000-8000-000000000003'), array['17000000'], 'undo restores the label');

-- Not the same story
select lives_ok($$insert into public.story_group_fixes (item_id, group_id) values
  ('30000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001')$$, 'split one card out');
select is((select story_group_id from public.feed_items where id = '30000000-0000-4000-8000-000000000001'), null, 'the split card leaves the fold');
select is((select story_folded from public.feed_items where id = '30000000-0000-4000-8000-000000000002'), false, 'the next newest leads now');
select throws_ok($$insert into public.story_group_fixes (item_id, group_id) values
  ('30000000-0000-4000-8000-000000000004', '60000000-0000-4000-8000-000000000001')$$, '42501', null, 'cannot split an item that is not in the group');

-- The model setting (an admin can switch it by hand; issue 214)
select lives_ok($$update public.topic_settings set shown_model = 'heavy'$$, 'admin switches to heavy');
select is((select topics from public.feed_items where id = '30000000-0000-4000-8000-000000000004'), array['01000000'], 'heavy labels are shown');

-- Reader 2 -----------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b2"}', true);
update public.topic_settings set shown_model = 'distilled';
select is(public.topic_shown_model(), 'heavy'::public.topic_model, 'a non-admin cannot flip the switch');
select is((select count(*)::int from public.item_topics where owner_id is not null), 0, 'another reader sees no newsletter labels');
select is((select count(*)::int from public.topic_corrections), 0, 'another reader sees no corrections');

reset role;
select * from finish();
rollback;
