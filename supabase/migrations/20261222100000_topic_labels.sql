-- Spec 113: topic labels and story groups for news and newsletters.
-- Schemas: packages/contracts/schemas (topic, item-topic, item-section-topic, topic-vector, topic-correction,
-- story-group, story-group-item, story-group-section, story-group-fix, topic-settings; feed-entry 3.8.0).
-- Rules: specs/113-topic-labels/data-model.md. Constitution VIII 4.2.0: topics filter the feed and a model
-- may fold the same story from several outlets into one card; neither changes any item's sort position.
-- Newsletter-derived rows (labels, sections, vectors, story matches, corrections) are owner-only and are
-- deleted with the newsletter (cascade from items).

-- 1. Types, the topic tree and the comparison setting ------------------------------------------

create type public.topic_model as enum ('heavy', 'distilled');

alter domain public.service_name drop constraint service_name_check;
alter domain public.service_name add constraint service_name_check
  check (value in ('news', 'gmail', 'bluesky', 'admin', 'alerts', 'topics'));

create table public.topics (
  code text primary key check (code ~ '^([0-9]{8}|x:[a-z_]{1,40})$'),
  parent_code text references public.topics (code),
  level smallint not null check (level between 1 and 6),
  iptc_name text not null check (length(iptc_name) between 1 and 200),
  reader_name text not null check (length(reader_name) between 1 and 80),
  tree_version text not null check (length(tree_version) between 1 and 40),
  check ((parent_code is null) = (level = 1))
);
create index topics_parent_idx on public.topics (parent_code);
alter table public.topics enable row level security;
revoke all on table public.topics from anon, authenticated;
grant select on public.topics to authenticated;
create policy topics_select on public.topics for select to authenticated using (true);
comment on table public.topics is
  'IPTC Media Topics (CC BY 4.0, (c) IPTC) plus the project''s changes; seeded from packages/contracts/data/topic-tree.json (spec 113).';

create table public.topic_settings (
  id boolean primary key default true check (id),
  shown_model public.topic_model not null default 'distilled',
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
insert into public.topic_settings (id) values (true);
alter table public.topic_settings enable row level security;
revoke all on table public.topic_settings from anon, authenticated;
grant select on public.topic_settings to authenticated;
grant update (shown_model) on public.topic_settings to authenticated;
create policy topic_settings_select on public.topic_settings for select to authenticated using (true);
create policy topic_settings_update on public.topic_settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
comment on table public.topic_settings is
  'Which model''s topic labels and story groups every screen shows, during the heavy vs distilled comparison only (spec 113 FR-022).';

create function public.topic_settings_stamp() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := (select auth.uid());
  return new;
end;
$$;
create trigger topic_settings_stamp before update on public.topic_settings
  for each row execute function public.topic_settings_stamp();

create function public.topic_shown_model() returns public.topic_model
language sql
stable
security definer
set search_path = ''
as $$
  select s.shown_model from public.topic_settings s where s.id;
$$;
revoke all on function public.topic_shown_model() from public, anon;
grant execute on function public.topic_shown_model() to authenticated, service_role;

-- A topic and its ancestors, top level first.
create function public.topic_ancestors(p_code text) returns text[]
language sql
stable
set search_path = ''
as $$
  with recursive up(code, parent_code, depth) as (
    select t.code, t.parent_code, 0 from public.topics t where t.code = p_code
    union all
    select t.code, t.parent_code, up.depth + 1 from public.topics t join up on t.code = up.parent_code
  )
  select coalesce(array_agg(code order by depth desc), '{}') from up;
$$;
grant execute on function public.topic_ancestors(text) to authenticated, service_role;

-- Seed: generated from packages/contracts/data/topic-tree.json (rows sorted by level, so parents come first).
insert into public.topics (code, parent_code, level, iptc_name, reader_name, tree_version) values
('01000000', null, 1, 'arts, culture, entertainment and media', 'Arts and culture', 'iptc-2026-09-30+nr.1'),
('02000000', null, 1, 'crime, law and justice', 'Crime and justice', 'iptc-2026-09-30+nr.1'),
('03000000', null, 1, 'disaster, accident and emergency incident', 'Disasters', 'iptc-2026-09-30+nr.1'),
('04000000', null, 1, 'economy, business and finance', 'Business', 'iptc-2026-09-30+nr.1'),
('05000000', null, 1, 'education', 'Education', 'iptc-2026-09-30+nr.1'),
('06000000', null, 1, 'environment', 'Environment', 'iptc-2026-09-30+nr.1'),
('07000000', null, 1, 'health', 'Health', 'iptc-2026-09-30+nr.1'),
('08000000', null, 1, 'human interest', 'Human interest', 'iptc-2026-09-30+nr.1'),
('09000000', null, 1, 'labour', 'Labor', 'iptc-2026-09-30+nr.1'),
('10000000', null, 1, 'lifestyle and leisure', 'Lifestyle', 'iptc-2026-09-30+nr.1'),
('11000000', null, 1, 'politics and government', 'Politics', 'iptc-2026-09-30+nr.1'),
('12000000', null, 1, 'religion', 'Religion', 'iptc-2026-09-30+nr.1'),
('13000000', null, 1, 'science and technology', 'Science and tech', 'iptc-2026-09-30+nr.1'),
('14000000', null, 1, 'society', 'Society', 'iptc-2026-09-30+nr.1'),
('15000000', null, 1, 'sport', 'Sport', 'iptc-2026-09-30+nr.1'),
('16000000', null, 1, 'conflict, war and peace', 'Conflict and war', 'iptc-2026-09-30+nr.1'),
('17000000', null, 1, 'weather', 'Weather', 'iptc-2026-09-30+nr.1'),
('20000002', '01000000', 2, 'arts and entertainment', 'Arts and entertainment', 'iptc-2026-09-30+nr.1'),
('20000011', '10000000', 2, 'fashion', 'Fashion', 'iptc-2026-09-30+nr.1'),
('20000038', '01000000', 2, 'culture', 'Culture', 'iptc-2026-09-30+nr.1'),
('20000045', '01000000', 2, 'mass media', 'Mass media', 'iptc-2026-09-30+nr.1'),
('20000053', '16000000', 2, 'act of terror', 'Act of terror', 'iptc-2026-09-30+nr.1'),
('20000056', '16000000', 2, 'armed conflict', 'Armed conflict', 'iptc-2026-09-30+nr.1'),
('20000065', '16000000', 2, 'civil unrest', 'Civil unrest', 'iptc-2026-09-30+nr.1'),
('20000070', '16000000', 2, 'coup d''etat', 'Coup d''etat', 'iptc-2026-09-30+nr.1'),
('20000071', '16000000', 2, 'massacre', 'Massacre', 'iptc-2026-09-30+nr.1'),
('20000073', '16000000', 2, 'peace process', 'Peace process', 'iptc-2026-09-30+nr.1'),
('20000077', '16000000', 2, 'post-war reconstruction', 'Post-war reconstruction', 'iptc-2026-09-30+nr.1'),
('20000082', '02000000', 2, 'crime', 'Crime', 'iptc-2026-09-30+nr.1'),
('20000106', '02000000', 2, 'judiciary', 'Judiciary', 'iptc-2026-09-30+nr.1'),
('20000121', '02000000', 2, 'law', 'Law', 'iptc-2026-09-30+nr.1'),
('20000129', '02000000', 2, 'law enforcement', 'Law enforcement', 'iptc-2026-09-30+nr.1'),
('20000139', '03000000', 2, 'accident and emergency incident', 'Accident and emergency incident', 'iptc-2026-09-30+nr.1'),
('20000148', '03000000', 2, 'disaster', 'Disaster', 'iptc-2026-09-30+nr.1'),
('20000168', '03000000', 2, 'emergency response', 'Emergency response', 'iptc-2026-09-30+nr.1'),
('20000170', '04000000', 2, 'business information', 'Business information', 'iptc-2026-09-30+nr.1'),
('20000209', '04000000', 2, 'products and services', 'Products and services', 'iptc-2026-09-30+nr.1'),
('20000344', '04000000', 2, 'economy', 'Economy', 'iptc-2026-09-30+nr.1'),
('20000349', '04000000', 2, 'business enterprise', 'Business enterprise', 'iptc-2026-09-30+nr.1'),
('20000385', '04000000', 2, 'market and exchange', 'Market and exchange', 'iptc-2026-09-30+nr.1'),
('20000398', '05000000', 2, 'parents group', 'Parents group', 'iptc-2026-09-30+nr.1'),
('20000399', '05000000', 2, 'religious education', 'Religious education', 'iptc-2026-09-30+nr.1'),
('20000400', '05000000', 2, 'school', 'School', 'iptc-2026-09-30+nr.1'),
('20000410', '05000000', 2, 'social learning', 'Social learning', 'iptc-2026-09-30+nr.1'),
('20000412', '05000000', 2, 'curriculum', 'Curriculum', 'iptc-2026-09-30+nr.1'),
('20000413', '05000000', 2, 'educational testing and examinations', 'Educational testing and examinations', 'iptc-2026-09-30+nr.1'),
('20000414', '05000000', 2, 'entrance examination', 'Entrance examination', 'iptc-2026-09-30+nr.1'),
('20000415', '05000000', 2, 'students', 'Students', 'iptc-2026-09-30+nr.1'),
('20000416', '05000000', 2, 'teachers', 'Teachers', 'iptc-2026-09-30+nr.1'),
('20000418', '06000000', 2, 'climate change', 'Climate change', 'iptc-2026-09-30+nr.1'),
('20000420', '06000000', 2, 'conservation', 'Conservation', 'iptc-2026-09-30+nr.1'),
('20000424', '06000000', 2, 'environmental pollution', 'Environmental pollution', 'iptc-2026-09-30+nr.1'),
('20000430', '06000000', 2, 'natural resource', 'Natural resource', 'iptc-2026-09-30+nr.1'),
('20000441', '06000000', 2, 'nature', 'Nature', 'iptc-2026-09-30+nr.1'),
('20000446', '07000000', 2, 'disease and condition', 'Disease and condition', 'iptc-2026-09-30+nr.1'),
('20000461', '07000000', 2, 'health facility', 'Health facility', 'iptc-2026-09-30+nr.1'),
('20000463', '07000000', 2, 'health organisation', 'Health organisation', 'iptc-2026-09-30+nr.1'),
('20000464', '07000000', 2, 'health treatment and procedure', 'Health treatment and procedure', 'iptc-2026-09-30+nr.1'),
('20000480', '07000000', 2, 'government health care', 'Government health care', 'iptc-2026-09-30+nr.1'),
('20000483', '07000000', 2, 'health insurance', 'Health insurance', 'iptc-2026-09-30+nr.1'),
('20000484', '07000000', 2, 'private health care', 'Private health care', 'iptc-2026-09-30+nr.1'),
('20000485', '07000000', 2, 'medical profession', 'Medical profession', 'iptc-2026-09-30+nr.1'),
('20000498', '08000000', 2, 'award and prize', 'Award and prize', 'iptc-2026-09-30+nr.1'),
('20000499', '08000000', 2, 'record and achievement', 'Record and achievement', 'iptc-2026-09-30+nr.1'),
('20000501', '08000000', 2, 'ceremony', 'Ceremony', 'iptc-2026-09-30+nr.1'),
('20000503', '08000000', 2, 'human mishap', 'Human mishap', 'iptc-2026-09-30+nr.1'),
('20000504', '08000000', 2, 'high society', 'High society', 'iptc-2026-09-30+nr.1'),
('20000505', '08000000', 2, 'celebrity', 'Celebrity', 'iptc-2026-09-30+nr.1'),
('20000509', '09000000', 2, 'employment', 'Employment', 'iptc-2026-09-30+nr.1'),
('20000521', '09000000', 2, 'employment legislation', 'Employment legislation', 'iptc-2026-09-30+nr.1'),
('20000523', '09000000', 2, 'labour market', 'Labour market', 'iptc-2026-09-30+nr.1'),
('20000524', '09000000', 2, 'labour relations', 'Labour relations', 'iptc-2026-09-30+nr.1'),
('20000531', '09000000', 2, 'retirement', 'Retirement', 'iptc-2026-09-30+nr.1'),
('20000533', '09000000', 2, 'unemployment', 'Unemployment', 'iptc-2026-09-30+nr.1'),
('20000536', '09000000', 2, 'unions', 'Unions', 'iptc-2026-09-30+nr.1'),
('20000538', '10000000', 2, 'leisure', 'Leisure', 'iptc-2026-09-30+nr.1'),
('20000565', '10000000', 2, 'lifestyle', 'Lifestyle', 'iptc-2026-09-30+nr.1'),
('20000574', '11000000', 2, 'election', 'Election', 'iptc-2026-09-30+nr.1'),
('20000587', '14000000', 2, 'fundamental rights', 'Fundamental rights', 'iptc-2026-09-30+nr.1'),
('20000593', '11000000', 2, 'government', 'Government', 'iptc-2026-09-30+nr.1'),
('20000621', '11000000', 2, 'government policy', 'Government policy', 'iptc-2026-09-30+nr.1'),
('20000638', '11000000', 2, 'international relations', 'International relations', 'iptc-2026-09-30+nr.1'),
('20000646', '11000000', 2, 'non-governmental organisation (NGO)', 'Non-governmental organisation (NGO)', 'iptc-2026-09-30+nr.1'),
('20000648', '11000000', 2, 'political prisoners and dissenters', 'Political prisoners and dissenters', 'iptc-2026-09-30+nr.1'),
('20000657', '12000000', 2, 'belief systems', 'Belief systems', 'iptc-2026-09-30+nr.1'),
('20000688', '12000000', 2, 'religious conflict', 'Religious conflict', 'iptc-2026-09-30+nr.1'),
('20000690', '12000000', 2, 'religious festival and holiday', 'Religious festival and holiday', 'iptc-2026-09-30+nr.1'),
('20000696', '12000000', 2, 'religious ritual', 'Religious ritual', 'iptc-2026-09-30+nr.1'),
('20000697', '12000000', 2, 'religious facility', 'Religious facility', 'iptc-2026-09-30+nr.1'),
('20000702', '12000000', 2, 'relations between religion and government', 'Relations between religion and government', 'iptc-2026-09-30+nr.1'),
('20000703', '12000000', 2, 'religious leader', 'Religious leader', 'iptc-2026-09-30+nr.1'),
('20000705', '12000000', 2, 'religious text', 'Religious text', 'iptc-2026-09-30+nr.1'),
('20000710', '13000000', 2, 'biomedical science', 'Biomedical science', 'iptc-2026-09-30+nr.1'),
('20000715', '13000000', 2, 'mathematics', 'Mathematics', 'iptc-2026-09-30+nr.1'),
('20000717', '13000000', 2, 'natural science', 'Natural science', 'iptc-2026-09-30+nr.1'),
('20000735', '13000000', 2, 'scientific research', 'Scientific research', 'iptc-2026-09-30+nr.1'),
('20000741', '13000000', 2, 'scientific institution', 'Scientific institution', 'iptc-2026-09-30+nr.1'),
('20000742', '13000000', 2, 'social sciences', 'Social sciences', 'iptc-2026-09-30+nr.1'),
('20000755', '13000000', 2, 'scientific standards', 'Scientific standards', 'iptc-2026-09-30+nr.1'),
('20000756', '13000000', 2, 'technology and engineering', 'Technology and engineering', 'iptc-2026-09-30+nr.1'),
('20000768', '14000000', 2, 'communities', 'Communities', 'iptc-2026-09-30+nr.1'),
('20000770', '14000000', 2, 'demographics', 'Demographics', 'iptc-2026-09-30+nr.1'),
('20000771', '14000000', 2, 'immigration', 'Immigration', 'iptc-2026-09-30+nr.1'),
('20000772', '14000000', 2, 'emigration', 'Emigration', 'iptc-2026-09-30+nr.1'),
('20000775', '14000000', 2, 'discrimination', 'Discrimination', 'iptc-2026-09-30+nr.1'),
('20000780', '14000000', 2, 'family', 'Family', 'iptc-2026-09-30+nr.1'),
('20000788', '14000000', 2, 'demographic group', 'Demographic group', 'iptc-2026-09-30+nr.1'),
('20000799', '14000000', 2, 'social condition', 'Social condition', 'iptc-2026-09-30+nr.1'),
('20000802', '14000000', 2, 'social problem', 'Social problem', 'iptc-2026-09-30+nr.1'),
('20000808', '14000000', 2, 'values', 'Values', 'iptc-2026-09-30+nr.1'),
('20000817', '14000000', 2, 'welfare', 'Welfare', 'iptc-2026-09-30+nr.1'),
('20000822', '15000000', 2, 'competitive sport', 'Competitive sport', 'iptc-2026-09-30+nr.1'),
('20001103', '15000000', 2, 'disciplinary action in sport', 'Disciplinary action in sport', 'iptc-2026-09-30+nr.1'),
('20001104', '15000000', 2, 'drug use in sport', 'Drug use in sport', 'iptc-2026-09-30+nr.1'),
('20001108', '15000000', 2, 'sport event', 'Sport event', 'iptc-2026-09-30+nr.1'),
('20001124', '15000000', 2, 'sport industry', 'Sport industry', 'iptc-2026-09-30+nr.1'),
('20001125', '15000000', 2, 'sport organisation', 'Sport organisation', 'iptc-2026-09-30+nr.1'),
('20001126', '15000000', 2, 'sport venue', 'Sport venue', 'iptc-2026-09-30+nr.1'),
('20001128', '17000000', 2, 'weather forecast', 'Weather forecast', 'iptc-2026-09-30+nr.1'),
('20001129', '17000000', 2, 'weather phenomena', 'Weather phenomena', 'iptc-2026-09-30+nr.1'),
('20001130', '17000000', 2, 'weather statistic', 'Weather statistic', 'iptc-2026-09-30+nr.1'),
('20001131', '17000000', 2, 'weather warning', 'Weather warning', 'iptc-2026-09-30+nr.1'),
('20001148', '15000000', 2, 'sports transaction', 'Sports transaction', 'iptc-2026-09-30+nr.1'),
('20001216', '05000000', 2, 'vocational education', 'Vocational education', 'iptc-2026-09-30+nr.1'),
('20001217', '05000000', 2, 'educational grading', 'Educational grading', 'iptc-2026-09-30+nr.1'),
('20001237', '08000000', 2, 'anniversary', 'Anniversary', 'iptc-2026-09-30+nr.1'),
('20001238', '08000000', 2, 'birthday', 'Birthday', 'iptc-2026-09-30+nr.1'),
('20001301', '15000000', 2, 'sport achievement', 'Sport achievement', 'iptc-2026-09-30+nr.1'),
('20001323', '15000000', 2, 'sports coaching', 'Sports coaching', 'iptc-2026-09-30+nr.1'),
('20001324', '15000000', 2, 'sports management and ownership', 'Sports management and ownership', 'iptc-2026-09-30+nr.1'),
('20001325', '15000000', 2, 'sports officiating', 'Sports officiating', 'iptc-2026-09-30+nr.1'),
('20001337', '05000000', 2, 'online and remote learning', 'Online and remote learning', 'iptc-2026-09-30+nr.1'),
('20001339', '10000000', 2, 'wellness', 'Wellness', 'iptc-2026-09-30+nr.1'),
('20001358', '07000000', 2, 'public health', 'Public health', 'iptc-2026-09-30+nr.1'),
('20001361', '16000000', 2, 'cyber warfare', 'Cyber warfare', 'iptc-2026-09-30+nr.1'),
('20001373', '14000000', 2, 'diversity, equity and inclusion', 'Diversity, equity and inclusion', 'iptc-2026-09-30+nr.1'),
('20001374', '06000000', 2, 'sustainability', 'Sustainability', 'iptc-2026-09-30+nr.1'),
('20001377', '16000000', 2, 'war victims', 'War victims', 'iptc-2026-09-30+nr.1'),
('x:gifts_shopping', '10000000', 2, 'Gifts and shopping', 'Gifts and shopping', 'iptc-2026-09-30+nr.1'),
('x:things_to_do', '10000000', 2, 'Things to do', 'Things to do', 'iptc-2026-09-30+nr.1'),
('20000003', '20000002', 3, 'animation', 'Animation', 'iptc-2026-09-30+nr.1'),
('20000004', '20000002', 3, 'cartoon', 'Cartoon', 'iptc-2026-09-30+nr.1'),
('20000005', '20000002', 3, 'cinema', 'Cinema', 'iptc-2026-09-30+nr.1'),
('20000007', '20000002', 3, 'dance', 'Dance', 'iptc-2026-09-30+nr.1'),
('20000012', '20000011', 3, 'jewellery', 'Jewellery', 'iptc-2026-09-30+nr.1'),
('20000013', '20000002', 3, 'literature', 'Literature', 'iptc-2026-09-30+nr.1'),
('20000018', '20000002', 3, 'music', 'Music', 'iptc-2026-09-30+nr.1'),
('20000029', '20000002', 3, 'theatre', 'Theatre', 'iptc-2026-09-30+nr.1'),
('20000031', '20000002', 3, 'visual arts', 'Visual arts', 'iptc-2026-09-30+nr.1'),
('20000039', '20000038', 3, 'cultural development', 'Cultural development', 'iptc-2026-09-30+nr.1'),
('20000040', '20000038', 3, 'customs and tradition', 'Customs and tradition', 'iptc-2026-09-30+nr.1'),
('20000041', '20000038', 3, 'festive event (culture)', 'Festive event (culture)', 'iptc-2026-09-30+nr.1'),
('20000042', '20000038', 3, 'language', 'Language', 'iptc-2026-09-30+nr.1'),
('20000043', '20000038', 3, 'library and museum', 'Library and museum', 'iptc-2026-09-30+nr.1'),
('20000044', '20000038', 3, 'monument and heritage site', 'Monument and heritage site', 'iptc-2026-09-30+nr.1'),
('20000046', '20000045', 3, 'news media', 'News media', 'iptc-2026-09-30+nr.1'),
('20000047', '20000045', 3, 'newspaper', 'Newspaper', 'iptc-2026-09-30+nr.1'),
('20000048', '20000045', 3, 'online media outlet', 'Online media outlet', 'iptc-2026-09-30+nr.1'),
('20000049', '20000045', 3, 'periodical', 'Periodical', 'iptc-2026-09-30+nr.1'),
('20000050', '20000045', 3, 'radio', 'Radio', 'iptc-2026-09-30+nr.1'),
('20000051', '20000045', 3, 'television', 'Television', 'iptc-2026-09-30+nr.1'),
('20000054', '20000053', 3, 'act of bioterrorism', 'Act of bioterrorism', 'iptc-2026-09-30+nr.1'),
('20000055', '20000053', 3, 'terrorist bombings', 'Terrorist bombings', 'iptc-2026-09-30+nr.1'),
('20000057', '20000056', 3, 'guerrilla activity', 'Guerrilla activity', 'iptc-2026-09-30+nr.1'),
('20000058', '20000056', 3, 'international military intervention', 'International military intervention', 'iptc-2026-09-30+nr.1'),
('20000059', '20000073', 3, 'peacekeeping force', 'Peacekeeping force', 'iptc-2026-09-30+nr.1'),
('20000060', '20000056', 3, 'military occupation', 'Military occupation', 'iptc-2026-09-30+nr.1'),
('20000061', '20001377', 3, 'missing in action', 'Missing in action', 'iptc-2026-09-30+nr.1'),
('20000062', '20000056', 3, 'war', 'War', 'iptc-2026-09-30+nr.1'),
('20000066', '20000065', 3, 'protests and demonstrations', 'Protests and demonstrations', 'iptc-2026-09-30+nr.1'),
('20000067', '20000065', 3, 'rebellion', 'Rebellion', 'iptc-2026-09-30+nr.1'),
('20000068', '20000065', 3, 'revolution', 'Revolution', 'iptc-2026-09-30+nr.1'),
('20000069', '20000065', 3, 'riot', 'Riot', 'iptc-2026-09-30+nr.1'),
('20000072', '20000082', 3, 'genocide', 'Genocide', 'iptc-2026-09-30+nr.1'),
('20000074', '20000073', 3, 'peace envoy', 'Peace envoy', 'iptc-2026-09-30+nr.1'),
('20000075', '20000073', 3, 'peace plan', 'Peace plan', 'iptc-2026-09-30+nr.1'),
('20000076', '20000073', 3, 'peace talks', 'Peace talks', 'iptc-2026-09-30+nr.1'),
('20000078', '20000073', 3, 'disarmament', 'Disarmament', 'iptc-2026-09-30+nr.1'),
('20000079', '20000077', 3, 'ordnance clearance', 'Ordnance clearance', 'iptc-2026-09-30+nr.1'),
('20000080', '20001377', 3, 'prisoners of war', 'Prisoners of war', 'iptc-2026-09-30+nr.1'),
('20000083', '20000082', 3, 'arson', 'Arson', 'iptc-2026-09-30+nr.1'),
('20000084', '20000082', 3, 'assault', 'Assault', 'iptc-2026-09-30+nr.1'),
('20000086', '20000082', 3, 'cyber crime', 'Cyber crime', 'iptc-2026-09-30+nr.1'),
('20000087', '20000082', 3, 'corporate crime', 'Corporate crime', 'iptc-2026-09-30+nr.1'),
('20000093', '20000082', 3, 'corruption', 'Corruption', 'iptc-2026-09-30+nr.1'),
('20000095', '20000082', 3, 'drug related crimes', 'Drug related crimes', 'iptc-2026-09-30+nr.1'),
('20000097', '20000082', 3, 'fraud', 'Fraud', 'iptc-2026-09-30+nr.1'),
('20000098', '20000082', 3, 'hijacking', 'Hijacking', 'iptc-2026-09-30+nr.1'),
('20000099', '20000082', 3, 'homicide', 'Homicide', 'iptc-2026-09-30+nr.1'),
('20000100', '20000082', 3, 'kidnapping', 'Kidnapping', 'iptc-2026-09-30+nr.1'),
('20000101', '20000082', 3, 'organised crime', 'Organised crime', 'iptc-2026-09-30+nr.1'),
('20000103', '20000082', 3, 'terrorism', 'Terrorism', 'iptc-2026-09-30+nr.1'),
('20000104', '20000082', 3, 'robbery and theft', 'Robbery and theft', 'iptc-2026-09-30+nr.1'),
('20000105', '20000082', 3, 'war crime', 'War crime', 'iptc-2026-09-30+nr.1'),
('20000107', '20000106', 3, 'court', 'Court', 'iptc-2026-09-30+nr.1'),
('20000116', '20000106', 3, 'out of court procedures', 'Out of court procedures', 'iptc-2026-09-30+nr.1'),
('20000118', '20000106', 3, 'prosecution and prosecutors', 'Prosecution and prosecutors', 'iptc-2026-09-30+nr.1'),
('20000120', '20000587', 3, 'civil rights', 'Civil rights', 'iptc-2026-09-30+nr.1'),
('20000122', '20000121', 3, 'civil law', 'Civil law', 'iptc-2026-09-30+nr.1'),
('20000125', '20000121', 3, 'criminal law', 'Criminal law', 'iptc-2026-09-30+nr.1'),
('20000126', '20000121', 3, 'international law', 'International law', 'iptc-2026-09-30+nr.1'),
('20000130', '20000129', 3, 'arrest', 'Arrest', 'iptc-2026-09-30+nr.1'),
('20000131', '20000129', 3, 'investigation (criminal)', 'Investigation (criminal)', 'iptc-2026-09-30+nr.1'),
('20000133', '20000129', 3, 'police', 'Police', 'iptc-2026-09-30+nr.1'),
('20000140', '20000139', 3, 'explosion accident and incident', 'Explosion accident and incident', 'iptc-2026-09-30+nr.1'),
('20000141', '20000139', 3, 'industrial accident and incident', 'Industrial accident and incident', 'iptc-2026-09-30+nr.1'),
('20000143', '20000139', 3, 'transportation accident and incident', 'Transportation accident and incident', 'iptc-2026-09-30+nr.1'),
('20000149', '20000148', 3, 'famine', 'Famine', 'iptc-2026-09-30+nr.1'),
('20000150', '20000148', 3, 'fire', 'Fire', 'iptc-2026-09-30+nr.1'),
('20000151', '20000148', 3, 'natural disaster', 'Natural disaster', 'iptc-2026-09-30+nr.1'),
('20000161', '20000139', 3, 'structural failure', 'Structural failure', 'iptc-2026-09-30+nr.1'),
('20000183', '20000170', 3, 'business financing', 'Business financing', 'iptc-2026-09-30+nr.1'),
('20000188', '20000170', 3, 'human resources', 'Human resources', 'iptc-2026-09-30+nr.1'),
('20000192', '20000170', 3, 'business strategy and marketing', 'Business strategy and marketing', 'iptc-2026-09-30+nr.1'),
('20000199', '20000170', 3, 'business governance', 'Business governance', 'iptc-2026-09-30+nr.1'),
('20000210', '20000209', 3, 'agriculture', 'Agriculture', 'iptc-2026-09-30+nr.1'),
('20000213', '20000209', 3, 'commercial fishing', 'Commercial fishing', 'iptc-2026-09-30+nr.1'),
('20000214', '20000209', 3, 'forestry and timber', 'Forestry and timber', 'iptc-2026-09-30+nr.1'),
('20000217', '20000209', 3, 'chemicals', 'Chemicals', 'iptc-2026-09-30+nr.1'),
('20000224', '20000209', 3, 'plastic', 'Plastic', 'iptc-2026-09-30+nr.1'),
('20000225', '20000209', 3, 'computing and information technology', 'Computing and information technology', 'iptc-2026-09-30+nr.1'),
('20000235', '20000209', 3, 'construction and property', 'Construction and property', 'iptc-2026-09-30+nr.1'),
('20000243', '20000209', 3, 'consumer goods', 'Consumer goods', 'iptc-2026-09-30+nr.1'),
('20000256', '20000209', 3, 'energy and resource', 'Energy and resource', 'iptc-2026-09-30+nr.1'),
('20000294', '20000209', 3, 'manufacturing and engineering', 'Manufacturing and engineering', 'iptc-2026-09-30+nr.1'),
('20000304', '20000209', 3, 'media and entertainment industry', 'Media and entertainment industry', 'iptc-2026-09-30+nr.1'),
('20000316', '20000209', 3, 'metal and mineral mining and refining', 'Metal and mineral mining and refining', 'iptc-2026-09-30+nr.1'),
('20000331', '20000209', 3, 'tourism and leisure industry', 'Tourism and leisure industry', 'iptc-2026-09-30+nr.1'),
('20000337', '20000209', 3, 'transport', 'Transport', 'iptc-2026-09-30+nr.1'),
('20000339', '20000509', 3, 'commuting', 'Commuting', 'iptc-2026-09-30+nr.1'),
('20000345', '20000621', 3, 'economic policy', 'Economic policy', 'iptc-2026-09-30+nr.1'),
('20000346', '20000344', 3, 'economic trends and indicators', 'Economic trends and indicators', 'iptc-2026-09-30+nr.1'),
('20000350', '20000344', 3, 'central bank', 'Central bank', 'iptc-2026-09-30+nr.1'),
('20000355', '20000344', 3, 'currency', 'Currency', 'iptc-2026-09-30+nr.1'),
('20000363', '20000344', 3, 'economic organisation', 'Economic organisation', 'iptc-2026-09-30+nr.1'),
('20000364', '20000344', 3, 'emerging market', 'Emerging market', 'iptc-2026-09-30+nr.1'),
('20000372', '20000344', 3, 'international economic institution', 'International economic institution', 'iptc-2026-09-30+nr.1'),
('20000373', '20000344', 3, 'international trade', 'International trade', 'iptc-2026-09-30+nr.1'),
('20000379', '20000344', 3, 'monetary policy', 'Monetary policy', 'iptc-2026-09-30+nr.1'),
('20000381', '20000344', 3, 'mutual funds', 'Mutual funds', 'iptc-2026-09-30+nr.1'),
('20000386', '20000385', 3, 'commodities market', 'Commodities market', 'iptc-2026-09-30+nr.1'),
('20000390', '20000385', 3, 'debt market', 'Debt market', 'iptc-2026-09-30+nr.1'),
('20000391', '20000385', 3, 'foreign exchange market', 'Foreign exchange market', 'iptc-2026-09-30+nr.1'),
('20000392', '20000385', 3, 'loan market', 'Loan market', 'iptc-2026-09-30+nr.1'),
('20000401', '20000400', 3, 'primary education', 'Primary education', 'iptc-2026-09-30+nr.1'),
('20000403', '20000400', 3, 'adult and continuing education', 'Adult and continuing education', 'iptc-2026-09-30+nr.1'),
('20000404', '20000400', 3, 'upper secondary education', 'Upper secondary education', 'iptc-2026-09-30+nr.1'),
('20000405', '20000400', 3, 'college and university', 'College and university', 'iptc-2026-09-30+nr.1'),
('20000408', '20000400', 3, 'lower secondary education', 'Lower secondary education', 'iptc-2026-09-30+nr.1'),
('20000409', '20000400', 3, 'early childhood education', 'Early childhood education', 'iptc-2026-09-30+nr.1'),
('20000422', '20000420', 3, 'nature preserve', 'Nature preserve', 'iptc-2026-09-30+nr.1'),
('20000423', '20000621', 3, 'environmental policy', 'Environmental policy', 'iptc-2026-09-30+nr.1'),
('20000425', '20000424', 3, 'air pollution', 'Air pollution', 'iptc-2026-09-30+nr.1'),
('20000426', '20000424', 3, 'environmental clean-up', 'Environmental clean-up', 'iptc-2026-09-30+nr.1'),
('20000427', '20000424', 3, 'hazardous material', 'Hazardous material', 'iptc-2026-09-30+nr.1'),
('20000428', '20000424', 3, 'waste material', 'Waste material', 'iptc-2026-09-30+nr.1'),
('20000429', '20000424', 3, 'water pollution', 'Water pollution', 'iptc-2026-09-30+nr.1'),
('20000433', '20000441', 3, 'forest', 'Forest', 'iptc-2026-09-30+nr.1'),
('20000434', '20000441', 3, 'mountain', 'Mountain', 'iptc-2026-09-30+nr.1'),
('20000438', '20000441', 3, 'ocean', 'Ocean', 'iptc-2026-09-30+nr.1'),
('20000439', '20000441', 3, 'river', 'River', 'iptc-2026-09-30+nr.1'),
('20000440', '20000441', 3, 'wetland', 'Wetland', 'iptc-2026-09-30+nr.1'),
('20000442', '20000441', 3, 'ecosystem', 'Ecosystem', 'iptc-2026-09-30+nr.1'),
('20000443', '20000441', 3, 'endangered species', 'Endangered species', 'iptc-2026-09-30+nr.1'),
('20000444', '20000441', 3, 'invasive species', 'Invasive species', 'iptc-2026-09-30+nr.1'),
('20000447', '20000446', 3, 'cancer', 'Cancer', 'iptc-2026-09-30+nr.1'),
('20000448', '20000446', 3, 'communicable disease', 'Communicable disease', 'iptc-2026-09-30+nr.1'),
('20000454', '20000446', 3, 'heart disease', 'Heart disease', 'iptc-2026-09-30+nr.1'),
('20000456', '20000446', 3, 'injury', 'Injury', 'iptc-2026-09-30+nr.1'),
('20000457', '20000446', 3, 'medical condition', 'Medical condition', 'iptc-2026-09-30+nr.1'),
('20000458', '20000446', 3, 'mental health and disorder', 'Mental health and disorder', 'iptc-2026-09-30+nr.1'),
('20000462', '20000461', 3, 'hospital', 'Hospital', 'iptc-2026-09-30+nr.1'),
('20000465', '20000464', 3, 'diet', 'Diet', 'iptc-2026-09-30+nr.1'),
('20000467', '20000464', 3, 'non-prescription drug', 'Non-prescription drug', 'iptc-2026-09-30+nr.1'),
('20000468', '20000464', 3, 'prescription drug', 'Prescription drug', 'iptc-2026-09-30+nr.1'),
('20000469', '20000464', 3, 'medical test', 'Medical test', 'iptc-2026-09-30+nr.1'),
('20000470', '20000464', 3, 'health care approach', 'Health care approach', 'iptc-2026-09-30+nr.1'),
('20000477', '20000464', 3, 'vaccine', 'Vaccine', 'iptc-2026-09-30+nr.1'),
('20000478', '20000464', 3, 'therapy', 'Therapy', 'iptc-2026-09-30+nr.1'),
('20000479', '20000621', 3, 'healthcare policy', 'Healthcare policy', 'iptc-2026-09-30+nr.1'),
('20000486', '20000485', 3, 'medical service', 'Medical service', 'iptc-2026-09-30+nr.1'),
('20000487', '20000485', 3, 'medical specialisation', 'Medical specialisation', 'iptc-2026-09-30+nr.1'),
('20000492', '20000485', 3, 'medical staff', 'Medical staff', 'iptc-2026-09-30+nr.1'),
('20000500', '20000441', 3, 'animal', 'Animal', 'iptc-2026-09-30+nr.1'),
('20000506', '20000504', 3, 'royalty', 'Royalty', 'iptc-2026-09-30+nr.1'),
('20000507', '20000441', 3, 'flowers and plants', 'Flowers and plants', 'iptc-2026-09-30+nr.1'),
('20000510', '20000509', 3, 'apprenticeship', 'Apprenticeship', 'iptc-2026-09-30+nr.1'),
('20000511', '20000509', 3, 'child labour', 'Child labour', 'iptc-2026-09-30+nr.1'),
('20000512', '20000509', 3, 'employee', 'Employee', 'iptc-2026-09-30+nr.1'),
('20000513', '20000509', 3, 'employer', 'Employer', 'iptc-2026-09-30+nr.1'),
('20000514', '20000509', 3, 'employment training', 'Employment training', 'iptc-2026-09-30+nr.1'),
('20000518', '20000509', 3, 'wages and benefits', 'Wages and benefits', 'iptc-2026-09-30+nr.1'),
('20000522', '20000521', 3, 'workplace health and safety', 'Workplace health and safety', 'iptc-2026-09-30+nr.1'),
('20000525', '20000524', 3, 'collective agreements', 'Collective agreements', 'iptc-2026-09-30+nr.1'),
('20000529', '20000524', 3, 'labour dispute', 'Labour dispute', 'iptc-2026-09-30+nr.1'),
('20000532', '20000531', 3, 'pension', 'Pension', 'iptc-2026-09-30+nr.1'),
('20000535', '20000533', 3, 'unemployment benefits', 'Unemployment benefits', 'iptc-2026-09-30+nr.1'),
('20000539', '20000538', 3, 'club and association', 'Club and association', 'iptc-2026-09-30+nr.1'),
('20000540', '20000538', 3, 'game', 'Game', 'iptc-2026-09-30+nr.1'),
('20000549', '20000538', 3, 'gaming and lottery', 'Gaming and lottery', 'iptc-2026-09-30+nr.1'),
('20000550', '20000538', 3, 'hobby', 'Hobby', 'iptc-2026-09-30+nr.1'),
('20000551', '20000538', 3, 'holiday', 'Holiday', 'iptc-2026-09-30+nr.1'),
('20000553', '20000538', 3, 'leisure venue', 'Leisure venue', 'iptc-2026-09-30+nr.1'),
('20000560', '20000538', 3, 'outdoor recreational activities', 'Outdoor recreational activities', 'iptc-2026-09-30+nr.1'),
('20000563', '20000538', 3, 'travel and tourism', 'Travel and tourism', 'iptc-2026-09-30+nr.1'),
('20000569', '20000565', 3, 'organic food', 'Organic food', 'iptc-2026-09-30+nr.1'),
('20000570', '20000565', 3, 'house and home', 'House and home', 'iptc-2026-09-30+nr.1'),
('20000572', '20000565', 3, 'trend', 'Trend', 'iptc-2026-09-30+nr.1'),
('20000575', '20000574', 3, 'citizens'' initiative and recall', 'Citizens'' initiative and recall', 'iptc-2026-09-30+nr.1'),
('20000576', '20000574', 3, 'voting system', 'Voting system', 'iptc-2026-09-30+nr.1'),
('20000577', '20000574', 3, 'intergovernmental elections', 'Intergovernmental elections', 'iptc-2026-09-30+nr.1'),
('20000578', '20000574', 3, 'local elections', 'Local elections', 'iptc-2026-09-30+nr.1'),
('20000579', '20000574', 3, 'national elections', 'National elections', 'iptc-2026-09-30+nr.1'),
('20000581', '20000574', 3, 'campaign finance', 'Campaign finance', 'iptc-2026-09-30+nr.1'),
('20000582', '20000574', 3, 'political candidates', 'Political candidates', 'iptc-2026-09-30+nr.1'),
('20000583', '20000574', 3, 'primary elections', 'Primary elections', 'iptc-2026-09-30+nr.1'),
('20000584', '20000574', 3, 'referendum', 'Referendum', 'iptc-2026-09-30+nr.1'),
('20000585', '20000574', 3, 'regional elections', 'Regional elections', 'iptc-2026-09-30+nr.1'),
('20000586', '20000574', 3, 'voting', 'Voting', 'iptc-2026-09-30+nr.1'),
('20000588', '20000587', 3, 'censorship and freedom of speech', 'Censorship and freedom of speech', 'iptc-2026-09-30+nr.1'),
('20000590', '20000587', 3, 'freedom of religion', 'Freedom of religion', 'iptc-2026-09-30+nr.1'),
('20000591', '20000587', 3, 'freedom of the press', 'Freedom of the press', 'iptc-2026-09-30+nr.1'),
('20000592', '20000587', 3, 'human rights', 'Human rights', 'iptc-2026-09-30+nr.1'),
('20000595', '20000593', 3, 'government employee', 'Government employee', 'iptc-2026-09-30+nr.1'),
('20000596', '20000593', 3, 'public officials', 'Public officials', 'iptc-2026-09-30+nr.1'),
('20000597', '20000593', 3, 'constitution (law)', 'Constitution (law)', 'iptc-2026-09-30+nr.1'),
('20000598', '20000593', 3, 'national security', 'National security', 'iptc-2026-09-30+nr.1'),
('20000606', '20000593', 3, 'executive (government)', 'Executive (government)', 'iptc-2026-09-30+nr.1'),
('20000607', '20000593', 3, 'government budget', 'Government budget', 'iptc-2026-09-30+nr.1'),
('20000610', '20000593', 3, 'head of state', 'Head of state', 'iptc-2026-09-30+nr.1'),
('20000611', '20000593', 3, 'impeachment', 'Impeachment', 'iptc-2026-09-30+nr.1'),
('20000612', '20000593', 3, 'local authority', 'Local authority', 'iptc-2026-09-30+nr.1'),
('20000613', '20000593', 3, 'minister or secretary (government)', 'Minister or secretary (government)', 'iptc-2026-09-30+nr.1'),
('20000614', '20000593', 3, 'national government', 'National government', 'iptc-2026-09-30+nr.1'),
('20000615', '20000593', 3, 'legislative body', 'Legislative body', 'iptc-2026-09-30+nr.1'),
('20000618', '20000593', 3, 'regional authority', 'Regional authority', 'iptc-2026-09-30+nr.1'),
('20000620', '20000621', 3, 'taxation policy', 'Taxation policy', 'iptc-2026-09-30+nr.1'),
('20000627', '20000621', 3, 'data protection policy', 'Data protection policy', 'iptc-2026-09-30+nr.1'),
('20000628', '20000621', 3, 'housing and urban planning policy', 'Housing and urban planning policy', 'iptc-2026-09-30+nr.1'),
('20000629', '20000621', 3, 'policy towards indigenous people', 'Policy towards indigenous people', 'iptc-2026-09-30+nr.1'),
('20000630', '20000621', 3, 'pension and welfare policy', 'Pension and welfare policy', 'iptc-2026-09-30+nr.1'),
('20000632', '20000621', 3, 'personal weapon control policy', 'Personal weapon control policy', 'iptc-2026-09-30+nr.1'),
('20000634', '20000621', 3, 'immigration policy', 'Immigration policy', 'iptc-2026-09-30+nr.1'),
('20000635', '20000621', 3, 'nuclear policy', 'Nuclear policy', 'iptc-2026-09-30+nr.1'),
('20000636', '20000621', 3, 'regulation of industry', 'Regulation of industry', 'iptc-2026-09-30+nr.1'),
('20000639', '20000638', 3, 'diplomacy', 'Diplomacy', 'iptc-2026-09-30+nr.1'),
('20000642', '20000638', 3, 'economic sanction', 'Economic sanction', 'iptc-2026-09-30+nr.1'),
('20000643', '20000638', 3, 'foreign aid', 'Foreign aid', 'iptc-2026-09-30+nr.1'),
('20000644', '20000638', 3, 'international organisation', 'International organisation', 'iptc-2026-09-30+nr.1'),
('20000645', '20000638', 3, 'refugees and internally displaced people', 'Refugees and internally displaced people', 'iptc-2026-09-30+nr.1'),
('20000650', '20000593', 3, 'lobbying', 'Lobbying', 'iptc-2026-09-30+nr.1'),
('20000653', '20000593', 3, 'political system', 'Political system', 'iptc-2026-09-30+nr.1'),
('20000658', '20000657', 3, 'Buddhism', 'Buddhism', 'iptc-2026-09-30+nr.1'),
('20000659', '20000657', 3, 'Christianity', 'Christianity', 'iptc-2026-09-30+nr.1'),
('20000673', '20000657', 3, 'Confucianism', 'Confucianism', 'iptc-2026-09-30+nr.1'),
('20000674', '20000657', 3, 'cult', 'Cult', 'iptc-2026-09-30+nr.1'),
('20000676', '20000657', 3, 'Hinduism', 'Hinduism', 'iptc-2026-09-30+nr.1'),
('20000677', '20000657', 3, 'Islam', 'Islam', 'iptc-2026-09-30+nr.1'),
('20000678', '20000657', 3, 'Jainism', 'Jainism', 'iptc-2026-09-30+nr.1'),
('20000679', '20000657', 3, 'Judaism', 'Judaism', 'iptc-2026-09-30+nr.1'),
('20000680', '20000657', 3, 'nature religion', 'Nature religion', 'iptc-2026-09-30+nr.1'),
('20000681', '20000657', 3, 'Zoroastrianism', 'Zoroastrianism', 'iptc-2026-09-30+nr.1'),
('20000682', '20000657', 3, 'Scientology', 'Scientology', 'iptc-2026-09-30+nr.1'),
('20000683', '20000657', 3, 'Shintoism', 'Shintoism', 'iptc-2026-09-30+nr.1'),
('20000684', '20000657', 3, 'Sikhism', 'Sikhism', 'iptc-2026-09-30+nr.1'),
('20000685', '20000657', 3, 'Taoism', 'Taoism', 'iptc-2026-09-30+nr.1'),
('20000686', '20000657', 3, 'Unificationism', 'Unificationism', 'iptc-2026-09-30+nr.1'),
('20000691', '20000690', 3, 'Christmas', 'Christmas', 'iptc-2026-09-30+nr.1'),
('20000692', '20000690', 3, 'Easter', 'Easter', 'iptc-2026-09-30+nr.1'),
('20000693', '20000690', 3, 'Pentecost', 'Pentecost', 'iptc-2026-09-30+nr.1'),
('20000694', '20000690', 3, 'Ramadan', 'Ramadan', 'iptc-2026-09-30+nr.1'),
('20000695', '20000690', 3, 'Yom Kippur', 'Yom Kippur', 'iptc-2026-09-30+nr.1'),
('20000698', '20000697', 3, 'church', 'Church', 'iptc-2026-09-30+nr.1'),
('20000699', '20000697', 3, 'mosque', 'Mosque', 'iptc-2026-09-30+nr.1'),
('20000700', '20000697', 3, 'synagogue', 'Synagogue', 'iptc-2026-09-30+nr.1'),
('20000704', '20000703', 3, 'pope', 'Pope', 'iptc-2026-09-30+nr.1'),
('20000706', '20000705', 3, 'Bible', 'Bible', 'iptc-2026-09-30+nr.1'),
('20000707', '20000705', 3, 'Qur''an', 'Qur''an', 'iptc-2026-09-30+nr.1'),
('20000708', '20000705', 3, 'Torah', 'Torah', 'iptc-2026-09-30+nr.1'),
('20000711', '20000710', 3, 'biotechnology', 'Biotechnology', 'iptc-2026-09-30+nr.1'),
('20000716', '20000756', 3, 'mechanical engineering', 'Mechanical engineering', 'iptc-2026-09-30+nr.1'),
('20000718', '20000717', 3, 'astronomy', 'Astronomy', 'iptc-2026-09-30+nr.1'),
('20000719', '20000717', 3, 'biology', 'Biology', 'iptc-2026-09-30+nr.1'),
('20000725', '20000717', 3, 'chemistry', 'Chemistry', 'iptc-2026-09-30+nr.1'),
('20000726', '20000717', 3, 'cosmology', 'Cosmology', 'iptc-2026-09-30+nr.1'),
('20000727', '20000717', 3, 'geology', 'Geology', 'iptc-2026-09-30+nr.1'),
('20000728', '20000717', 3, 'horticulture', 'Horticulture', 'iptc-2026-09-30+nr.1'),
('20000729', '20000717', 3, 'marine science', 'Marine science', 'iptc-2026-09-30+nr.1'),
('20000730', '20000717', 3, 'meteorology', 'Meteorology', 'iptc-2026-09-30+nr.1'),
('20000731', '20000717', 3, 'physics', 'Physics', 'iptc-2026-09-30+nr.1'),
('20000736', '20000735', 3, 'scientific innovation', 'Scientific innovation', 'iptc-2026-09-30+nr.1'),
('20000737', '20000735', 3, 'medical research', 'Medical research', 'iptc-2026-09-30+nr.1'),
('20000738', '20000735', 3, 'scientific exploration', 'Scientific exploration', 'iptc-2026-09-30+nr.1'),
('20000740', '20000735', 3, 'scientific publication', 'Scientific publication', 'iptc-2026-09-30+nr.1'),
('20000743', '20000742', 3, 'anthropology', 'Anthropology', 'iptc-2026-09-30+nr.1'),
('20000744', '20000742', 3, 'archaeology', 'Archaeology', 'iptc-2026-09-30+nr.1'),
('20000745', '20000742', 3, 'economics', 'Economics', 'iptc-2026-09-30+nr.1'),
('20000746', '20000742', 3, 'geography', 'Geography', 'iptc-2026-09-30+nr.1'),
('20000747', '20000742', 3, 'history', 'History', 'iptc-2026-09-30+nr.1'),
('20000748', '20000742', 3, 'information science', 'Information science', 'iptc-2026-09-30+nr.1'),
('20000749', '20000742', 3, 'study of law', 'Study of law', 'iptc-2026-09-30+nr.1'),
('20000750', '20000742', 3, 'linguistics', 'Linguistics', 'iptc-2026-09-30+nr.1'),
('20000751', '20000742', 3, 'philosophy', 'Philosophy', 'iptc-2026-09-30+nr.1'),
('20000752', '20000742', 3, 'political science', 'Political science', 'iptc-2026-09-30+nr.1'),
('20000753', '20000742', 3, 'psychology', 'Psychology', 'iptc-2026-09-30+nr.1'),
('20000754', '20000742', 3, 'sociology', 'Sociology', 'iptc-2026-09-30+nr.1'),
('20000757', '20000756', 3, 'aerospace engineering', 'Aerospace engineering', 'iptc-2026-09-30+nr.1'),
('20000759', '20000756', 3, 'agricultural technology', 'Agricultural technology', 'iptc-2026-09-30+nr.1'),
('20000760', '20000756', 3, 'civil engineering', 'Civil engineering', 'iptc-2026-09-30+nr.1'),
('20000761', '20000756', 3, 'electronic engineering', 'Electronic engineering', 'iptc-2026-09-30+nr.1'),
('20000762', '20000756', 3, 'identification technology', 'Identification technology', 'iptc-2026-09-30+nr.1'),
('20000763', '20000756', 3, 'information technology and computer science', 'Information technology and computer science', 'iptc-2026-09-30+nr.1'),
('20000764', '20000756', 3, 'materials science', 'Materials science', 'iptc-2026-09-30+nr.1'),
('20000765', '20000756', 3, 'micro science', 'Micro science', 'iptc-2026-09-30+nr.1'),
('20000769', '20000768', 3, 'social networking', 'Social networking', 'iptc-2026-09-30+nr.1'),
('20000773', '20000771', 3, 'illegal immigration', 'Illegal immigration', 'iptc-2026-09-30+nr.1'),
('20000774', '20000770', 3, 'population and census', 'Population and census', 'iptc-2026-09-30+nr.1'),
('20000776', '20000775', 3, 'ageism', 'Ageism', 'iptc-2026-09-30+nr.1'),
('20000777', '20000775', 3, 'racism', 'Racism', 'iptc-2026-09-30+nr.1'),
('20000778', '20000775', 3, 'religious discrimination', 'Religious discrimination', 'iptc-2026-09-30+nr.1'),
('20000779', '20000775', 3, 'sexism', 'Sexism', 'iptc-2026-09-30+nr.1'),
('20000781', '20000780', 3, 'adoption', 'Adoption', 'iptc-2026-09-30+nr.1'),
('20000782', '20000780', 3, 'Dating and Relationships', 'Dating and Relationships', 'iptc-2026-09-30+nr.1'),
('20000783', '20000780', 3, 'divorce', 'Divorce', 'iptc-2026-09-30+nr.1'),
('20000784', '20000780', 3, 'family planning', 'Family planning', 'iptc-2026-09-30+nr.1'),
('20000786', '20000780', 3, 'marriage', 'Marriage', 'iptc-2026-09-30+nr.1'),
('20000787', '20000780', 3, 'parenting', 'Parenting', 'iptc-2026-09-30+nr.1'),
('20000789', '20000788', 3, 'adults', 'Adults', 'iptc-2026-09-30+nr.1'),
('20000790', '20000788', 3, 'children', 'Children', 'iptc-2026-09-30+nr.1'),
('20000791', '20000788', 3, 'disabilities', 'Disabilities', 'iptc-2026-09-30+nr.1'),
('20000792', '20000788', 3, 'LGBTQ', 'LGBTQ', 'iptc-2026-09-30+nr.1'),
('20000793', '20000788', 3, 'gender', 'Gender', 'iptc-2026-09-30+nr.1'),
('20000794', '20000788', 3, 'infants', 'Infants', 'iptc-2026-09-30+nr.1'),
('20000795', '20000788', 3, 'national or ethnic minority', 'National or ethnic minority', 'iptc-2026-09-30+nr.1'),
('20000797', '20000788', 3, 'senior citizens', 'Senior citizens', 'iptc-2026-09-30+nr.1'),
('20000798', '20000788', 3, 'teenagers', 'Teenagers', 'iptc-2026-09-30+nr.1'),
('20000800', '20000799', 3, 'homelessness', 'Homelessness', 'iptc-2026-09-30+nr.1'),
('20000801', '20000799', 3, 'poverty', 'Poverty', 'iptc-2026-09-30+nr.1'),
('20000803', '20000802', 3, 'abusive behaviour', 'Abusive behaviour', 'iptc-2026-09-30+nr.1'),
('20000804', '20000802', 3, 'addiction', 'Addiction', 'iptc-2026-09-30+nr.1'),
('20000805', '20000802', 3, 'juvenile delinquency', 'Juvenile delinquency', 'iptc-2026-09-30+nr.1'),
('20000806', '20000802', 3, 'prostitution', 'Prostitution', 'iptc-2026-09-30+nr.1'),
('20000807', '20000802', 3, 'slavery', 'Slavery', 'iptc-2026-09-30+nr.1'),
('20000810', '20000808', 3, 'death and dying', 'Death and dying', 'iptc-2026-09-30+nr.1'),
('20000814', '20000808', 3, 'ethics', 'Ethics', 'iptc-2026-09-30+nr.1'),
('20000815', '20000808', 3, 'pornography', 'Pornography', 'iptc-2026-09-30+nr.1'),
('20000816', '20000808', 3, 'sexual behaviour', 'Sexual behaviour', 'iptc-2026-09-30+nr.1'),
('20000818', '20000817', 3, 'charity', 'Charity', 'iptc-2026-09-30+nr.1'),
('20000819', '20000817', 3, 'long-term care', 'Long-term care', 'iptc-2026-09-30+nr.1'),
('20000820', '20000817', 3, 'social services', 'Social services', 'iptc-2026-09-30+nr.1'),
('20000823', '20000822', 3, 'American football', 'American football', 'iptc-2026-09-30+nr.1'),
('20000824', '20000822', 3, 'archery', 'Archery', 'iptc-2026-09-30+nr.1'),
('20000827', '20000822', 3, 'athletics', 'Athletics', 'iptc-2026-09-30+nr.1'),
('20000846', '20000822', 3, 'Australian rules football', 'Australian rules football', 'iptc-2026-09-30+nr.1'),
('20000847', '20000822', 3, 'badminton', 'Badminton', 'iptc-2026-09-30+nr.1'),
('20000848', '20000822', 3, 'bandy', 'Bandy', 'iptc-2026-09-30+nr.1'),
('20000849', '20000822', 3, 'baseball', 'Baseball', 'iptc-2026-09-30+nr.1'),
('20000851', '20000822', 3, 'basketball', 'Basketball', 'iptc-2026-09-30+nr.1'),
('20000852', '20000822', 3, 'biathlon', 'Biathlon', 'iptc-2026-09-30+nr.1'),
('20000853', '20000822', 3, 'billiards', 'Billiards', 'iptc-2026-09-30+nr.1'),
('20000854', '20000822', 3, 'bobsleigh', 'Bobsleigh', 'iptc-2026-09-30+nr.1'),
('20000855', '20000822', 3, 'boules', 'Boules', 'iptc-2026-09-30+nr.1'),
('20000856', '20000822', 3, 'boxing', 'Boxing', 'iptc-2026-09-30+nr.1'),
('20000875', '20000822', 3, 'bullfighting', 'Bullfighting', 'iptc-2026-09-30+nr.1'),
('20000876', '20000822', 3, 'Canadian football', 'Canadian football', 'iptc-2026-09-30+nr.1'),
('20000877', '20000822', 3, 'canoeing', 'Canoeing', 'iptc-2026-09-30+nr.1'),
('20000883', '20000822', 3, 'casting (fishing)', 'Casting (fishing)', 'iptc-2026-09-30+nr.1'),
('20000886', '20000822', 3, 'mountaineering', 'Mountaineering', 'iptc-2026-09-30+nr.1'),
('20000887', '20000822', 3, 'sport climbing', 'Sport climbing', 'iptc-2026-09-30+nr.1'),
('20000888', '20000822', 3, 'cricket', 'Cricket', 'iptc-2026-09-30+nr.1'),
('20000889', '20000822', 3, 'croquet', 'Croquet', 'iptc-2026-09-30+nr.1'),
('20000890', '20000822', 3, 'curling', 'Curling', 'iptc-2026-09-30+nr.1'),
('20000892', '20000822', 3, 'cycling', 'Cycling', 'iptc-2026-09-30+nr.1'),
('20000911', '20000822', 3, 'competitive dancing', 'Competitive dancing', 'iptc-2026-09-30+nr.1'),
('20000912', '20000822', 3, 'darts', 'Darts', 'iptc-2026-09-30+nr.1'),
('20000913', '20000822', 3, 'diving', 'Diving', 'iptc-2026-09-30+nr.1'),
('20000919', '20000822', 3, 'dog racing', 'Dog racing', 'iptc-2026-09-30+nr.1'),
('20000922', '20000822', 3, 'duathlon', 'Duathlon', 'iptc-2026-09-30+nr.1'),
('20000923', '20000822', 3, 'equestrian', 'Equestrian', 'iptc-2026-09-30+nr.1'),
('20000929', '20000822', 3, 'fencing', 'Fencing', 'iptc-2026-09-30+nr.1'),
('20000933', '20000822', 3, 'hockey', 'Hockey', 'iptc-2026-09-30+nr.1'),
('20000934', '20000822', 3, 'figure skating', 'Figure skating', 'iptc-2026-09-30+nr.1'),
('20000936', '20000822', 3, 'fistball', 'Fistball', 'iptc-2026-09-30+nr.1'),
('20000937', '20000822', 3, 'floorball', 'Floorball', 'iptc-2026-09-30+nr.1'),
('20000938', '20000822', 3, 'flying disc sport', 'Flying disc sport', 'iptc-2026-09-30+nr.1'),
('20000939', '20000822', 3, 'Gaelic football', 'Gaelic football', 'iptc-2026-09-30+nr.1'),
('20000940', '20000822', 3, 'golf', 'Golf', 'iptc-2026-09-30+nr.1'),
('20000942', '20000822', 3, 'gymnastics', 'Gymnastics', 'iptc-2026-09-30+nr.1'),
('20000958', '20000822', 3, 'handball', 'Handball', 'iptc-2026-09-30+nr.1'),
('20000960', '20000822', 3, 'horse racing', 'Horse racing', 'iptc-2026-09-30+nr.1'),
('20000965', '20000822', 3, 'ice hockey', 'Ice hockey', 'iptc-2026-09-30+nr.1'),
('20000968', '20000822', 3, 'Jai Alai (Pelota)', 'Jai Alai (Pelota)', 'iptc-2026-09-30+nr.1'),
('20000978', '20000822', 3, 'kabaddi', 'Kabaddi', 'iptc-2026-09-30+nr.1'),
('20000979', '20000822', 3, 'kayaking', 'Kayaking', 'iptc-2026-09-30+nr.1'),
('20000986', '20000822', 3, 'lacrosse', 'Lacrosse', 'iptc-2026-09-30+nr.1'),
('20000987', '20000822', 3, 'luge', 'Luge', 'iptc-2026-09-30+nr.1'),
('20000988', '20000822', 3, 'marathon', 'Marathon', 'iptc-2026-09-30+nr.1'),
('20000989', '20000822', 3, 'modern pentathlon', 'Modern pentathlon', 'iptc-2026-09-30+nr.1'),
('20000990', '20000822', 3, 'motorboat racing', 'Motorboat racing', 'iptc-2026-09-30+nr.1'),
('20000991', '20000822', 3, 'motor racing', 'Motor racing', 'iptc-2026-09-30+nr.1'),
('20000998', '20000822', 3, 'motorcycle racing', 'Motorcycle racing', 'iptc-2026-09-30+nr.1'),
('20001010', '20000822', 3, 'netball', 'Netball', 'iptc-2026-09-30+nr.1'),
('20001011', '20000822', 3, 'orienteering', 'Orienteering', 'iptc-2026-09-30+nr.1'),
('20001013', '20000822', 3, 'parachuting and skydiving', 'Parachuting and skydiving', 'iptc-2026-09-30+nr.1'),
('20001014', '20000822', 3, 'polo', 'Polo', 'iptc-2026-09-30+nr.1'),
('20001015', '20000822', 3, 'pool', 'Pool', 'iptc-2026-09-30+nr.1'),
('20001017', '20000822', 3, 'rodeo', 'Rodeo', 'iptc-2026-09-30+nr.1'),
('20001026', '20000822', 3, 'rowing', 'Rowing', 'iptc-2026-09-30+nr.1'),
('20001038', '20000822', 3, 'sailing', 'Sailing', 'iptc-2026-09-30+nr.1'),
('20001047', '20000822', 3, 'sepak takraw', 'Sepak takraw', 'iptc-2026-09-30+nr.1'),
('20001048', '20000822', 3, 'shinty', 'Shinty', 'iptc-2026-09-30+nr.1'),
('20001049', '20000822', 3, 'sport shooting', 'Sport shooting', 'iptc-2026-09-30+nr.1'),
('20001055', '20000822', 3, 'skeleton', 'Skeleton', 'iptc-2026-09-30+nr.1'),
('20001056', '20000822', 3, 'skiing', 'Skiing', 'iptc-2026-09-30+nr.1'),
('20001063', '20000822', 3, 'snooker', 'Snooker', 'iptc-2026-09-30+nr.1'),
('20001064', '20000822', 3, 'snowboarding', 'Snowboarding', 'iptc-2026-09-30+nr.1'),
('20001065', '20000822', 3, 'football', 'Football', 'iptc-2026-09-30+nr.1'),
('20001066', '20000822', 3, 'softball', 'Softball', 'iptc-2026-09-30+nr.1'),
('20001067', '20000822', 3, 'speed skating', 'Speed skating', 'iptc-2026-09-30+nr.1'),
('20001068', '20000822', 3, 'squash and racquetball', 'Squash and racquetball', 'iptc-2026-09-30+nr.1'),
('20001069', '20000822', 3, 'sumo wrestling', 'Sumo wrestling', 'iptc-2026-09-30+nr.1'),
('20001070', '20000822', 3, 'surfing', 'Surfing', 'iptc-2026-09-30+nr.1'),
('20001071', '20000822', 3, 'swimming', 'Swimming', 'iptc-2026-09-30+nr.1'),
('20001083', '20000822', 3, 'table tennis', 'Table tennis', 'iptc-2026-09-30+nr.1'),
('20001085', '20000822', 3, 'tennis', 'Tennis', 'iptc-2026-09-30+nr.1'),
('20001086', '20000822', 3, 'tenpin bowling', 'Tenpin bowling', 'iptc-2026-09-30+nr.1'),
('20001087', '20000822', 3, 'triathlon', 'Triathlon', 'iptc-2026-09-30+nr.1'),
('20001089', '20000822', 3, 'volleyball', 'Volleyball', 'iptc-2026-09-30+nr.1'),
('20001091', '20000822', 3, 'water polo', 'Water polo', 'iptc-2026-09-30+nr.1'),
('20001092', '20000822', 3, 'water skiing', 'Water skiing', 'iptc-2026-09-30+nr.1'),
('20001093', '20000822', 3, 'weightlifting and powerlifting', 'Weightlifting and powerlifting', 'iptc-2026-09-30+nr.1'),
('20001097', '20000822', 3, 'windsurfing', 'Windsurfing', 'iptc-2026-09-30+nr.1'),
('20001098', '20000822', 3, 'wrestling', 'Wrestling', 'iptc-2026-09-30+nr.1'),
('20001132', '20000621', 3, 'cultural policy', 'Cultural policy', 'iptc-2026-09-30+nr.1'),
('20001135', '20000038', 3, 'art exhibition', 'Art exhibition', 'iptc-2026-09-30+nr.1'),
('20001143', '20000565', 3, 'party', 'Party', 'iptc-2026-09-30+nr.1'),
('20001147', '20000621', 3, 'sports policies', 'Sports policies', 'iptc-2026-09-30+nr.1'),
('20001151', '20000822', 3, 'short track speed skating', 'Short track speed skating', 'iptc-2026-09-30+nr.1'),
('20001154', '20000822', 3, 'chess', 'Chess', 'iptc-2026-09-30+nr.1'),
('20001155', '20000822', 3, 'roller sports', 'Roller sports', 'iptc-2026-09-30+nr.1'),
('20001157', '20000822', 3, 'martial arts', 'Martial arts', 'iptc-2026-09-30+nr.1'),
('20001158', '20000349', 3, 'start-up and entrepreneurial business', 'Start-up and entrepreneurial business', 'iptc-2026-09-30+nr.1'),
('20001171', '20000344', 3, 'sharing economy', 'Sharing economy', 'iptc-2026-09-30+nr.1'),
('20001172', '20000349', 3, 'small and medium enterprise', 'Small and medium enterprise', 'iptc-2026-09-30+nr.1'),
('20001174', '20000621', 3, 'regional development policy', 'Regional development policy', 'iptc-2026-09-30+nr.1'),
('20001175', '20000822', 3, 'artistic swimming', 'Artistic swimming', 'iptc-2026-09-30+nr.1'),
('20001176', '20000822', 3, 'rugby', 'Rugby', 'iptc-2026-09-30+nr.1'),
('20001177', '20001108', 3, 'Olympic Games', 'Olympic Games', 'iptc-2026-09-30+nr.1'),
('20001178', '20001108', 3, 'Paralympic Games', 'Paralympic Games', 'iptc-2026-09-30+nr.1'),
('20001179', '20000002', 3, 'series', 'Series', 'iptc-2026-09-30+nr.1'),
('20001181', '20000002', 3, 'festival', 'Festival', 'iptc-2026-09-30+nr.1'),
('20001182', '20000045', 3, 'social media', 'Social media', 'iptc-2026-09-30+nr.1'),
('20001183', '20000822', 3, 'esports', 'Esports', 'iptc-2026-09-30+nr.1'),
('20001193', '20000802', 3, 'sexual misconduct', 'Sexual misconduct', 'iptc-2026-09-30+nr.1'),
('20001196', '20000082', 3, 'reckless driving', 'Reckless driving', 'iptc-2026-09-30+nr.1'),
('20001197', '20000121', 3, 'administrative law', 'Administrative law', 'iptc-2026-09-30+nr.1'),
('20001206', '20000509', 3, 'self-employment', 'Self-employment', 'iptc-2026-09-30+nr.1'),
('20001212', '20000400', 3, 'religious school', 'Religious school', 'iptc-2026-09-30+nr.1'),
('20001213', '20000400', 3, 'state school', 'State school', 'iptc-2026-09-30+nr.1'),
('20001214', '20000400', 3, 'private school', 'Private school', 'iptc-2026-09-30+nr.1'),
('20001215', '20000400', 3, 'independent school', 'Independent school', 'iptc-2026-09-30+nr.1'),
('20001219', '20000464', 3, 'drug rehabilitation', 'Drug rehabilitation', 'iptc-2026-09-30+nr.1'),
('20001221', '20000464', 3, 'emergency care', 'Emergency care', 'iptc-2026-09-30+nr.1'),
('20001228', '20000464', 3, 'surgery', 'Surgery', 'iptc-2026-09-30+nr.1'),
('20001229', '20000461', 3, 'healthcare clinic', 'Healthcare clinic', 'iptc-2026-09-30+nr.1'),
('20001232', '20000817', 3, 'elderly care', 'Elderly care', 'iptc-2026-09-30+nr.1'),
('20001233', '20000501', 3, 'name ceremony', 'Name ceremony', 'iptc-2026-09-30+nr.1'),
('20001234', '20000501', 3, 'graduation', 'Graduation', 'iptc-2026-09-30+nr.1'),
('20001235', '20000501', 3, 'funeral and memorial service', 'Funeral and memorial service', 'iptc-2026-09-30+nr.1'),
('20001236', '20000501', 3, 'wedding', 'Wedding', 'iptc-2026-09-30+nr.1'),
('20001239', '20001339', 3, 'exercise and fitness', 'Exercise and fitness', 'iptc-2026-09-30+nr.1'),
('20001240', '20000822', 3, 'bodybuilding', 'Bodybuilding', 'iptc-2026-09-30+nr.1'),
('20001244', '20000209', 3, 'utilities', 'Utilities', 'iptc-2026-09-30+nr.1'),
('20001248', '20000011', 3, 'cosmetics', 'Cosmetics', 'iptc-2026-09-30+nr.1'),
('20001249', '20000011', 3, 'hairstyles', 'Hairstyles', 'iptc-2026-09-30+nr.1'),
('20001259', '20000593', 3, 'political party convention', 'Political party convention', 'iptc-2026-09-30+nr.1'),
('20001260', '20000593', 3, 'political committee', 'Political committee', 'iptc-2026-09-30+nr.1'),
('20001261', '20000593', 3, 'head of government', 'Head of government', 'iptc-2026-09-30+nr.1'),
('20001262', '20000593', 3, 'public inquiry', 'Public inquiry', 'iptc-2026-09-30+nr.1'),
('20001264', '20000621', 3, 'infrastructure policy', 'Infrastructure policy', 'iptc-2026-09-30+nr.1'),
('20001265', '20000621', 3, 'local government policy', 'Local government policy', 'iptc-2026-09-30+nr.1'),
('20001266', '20000574', 3, 'political debates', 'Political debates', 'iptc-2026-09-30+nr.1'),
('20001271', '20000690', 3, 'All Saints Day', 'All Saints Day', 'iptc-2026-09-30+nr.1'),
('20001272', '20000690', 3, 'Walpurgis night', 'Walpurgis night', 'iptc-2026-09-30+nr.1'),
('20001273', '20000696', 3, 'baptism', 'Baptism', 'iptc-2026-09-30+nr.1'),
('20001275', '20000523', 3, 'gig economy', 'Gig economy', 'iptc-2026-09-30+nr.1'),
('20001276', '20000509', 3, 'parental leave', 'Parental leave', 'iptc-2026-09-30+nr.1'),
('20001277', '20000509', 3, 'volunteering', 'Volunteering', 'iptc-2026-09-30+nr.1'),
('20001278', '20000349', 3, 'cooperative', 'Cooperative', 'iptc-2026-09-30+nr.1'),
('20001282', '20000822', 3, 'ringette', 'Ringette', 'iptc-2026-09-30+nr.1'),
('20001283', '20000082', 3, 'human smuggling and trafficking', 'Human smuggling and trafficking', 'iptc-2026-09-30+nr.1'),
('20001284', '20000802', 3, 'bullying', 'Bullying', 'iptc-2026-09-30+nr.1'),
('20001285', '20000082', 3, 'vandalism', 'Vandalism', 'iptc-2026-09-30+nr.1'),
('20001286', '20000822', 3, 'arm wrestling', 'Arm wrestling', 'iptc-2026-09-30+nr.1'),
('20001288', '20000788', 3, 'indigenous people', 'Indigenous people', 'iptc-2026-09-30+nr.1'),
('20001289', '20000209', 3, 'sales channel', 'Sales channel', 'iptc-2026-09-30+nr.1'),
('20001290', '20000817', 3, 'public housing', 'Public housing', 'iptc-2026-09-30+nr.1'),
('20001299', '20000129', 3, 'surveillance', 'Surveillance', 'iptc-2026-09-30+nr.1'),
('20001300', '20000587', 3, 'privacy', 'Privacy', 'iptc-2026-09-30+nr.1'),
('20001302', '20001301', 3, 'sports record', 'Sports record', 'iptc-2026-09-30+nr.1'),
('20001303', '20001301', 3, 'sports medal and trophy', 'Sports medal and trophy', 'iptc-2026-09-30+nr.1'),
('20001304', '20001301', 3, 'sports honour', 'Sports honour', 'iptc-2026-09-30+nr.1'),
('20001305', '20000822', 3, 'padel', 'Padel', 'iptc-2026-09-30+nr.1'),
('20001306', '20000822', 3, 'kiting', 'Kiting', 'iptc-2026-09-30+nr.1'),
('20001307', '20000822', 3, 'stand up paddleboarding (SUP)', 'Stand up paddleboarding (SUP)', 'iptc-2026-09-30+nr.1'),
('20001309', '20000822', 3, 'cheerleading', 'Cheerleading', 'iptc-2026-09-30+nr.1'),
('20001312', '20000593', 3, 'political leadership', 'Political leadership', 'iptc-2026-09-30+nr.1'),
('20001313', '20000082', 3, 'shootings', 'Shootings', 'iptc-2026-09-30+nr.1'),
('20001314', '20000082', 3, 'animal abuse', 'Animal abuse', 'iptc-2026-09-30+nr.1'),
('20001316', '20000638', 3, 'border dispute', 'Border dispute', 'iptc-2026-09-30+nr.1'),
('20001317', '20000817', 3, 'child care', 'Child care', 'iptc-2026-09-30+nr.1'),
('20001319', '20000045', 3, 'disinformation and misinformation', 'Disinformation and misinformation', 'iptc-2026-09-30+nr.1'),
('20001320', '20000082', 3, 'torture', 'Torture', 'iptc-2026-09-30+nr.1'),
('20001321', '20000139', 3, 'drowning', 'Drowning', 'iptc-2026-09-30+nr.1'),
('20001322', '20000446', 3, 'poisoning', 'Poisoning', 'iptc-2026-09-30+nr.1'),
('20001326', '20000587', 3, 'women''s rights', 'Women''s rights', 'iptc-2026-09-30+nr.1'),
('20001327', '20000788', 3, 'women', 'Women', 'iptc-2026-09-30+nr.1'),
('20001328', '20000788', 3, 'men', 'Men', 'iptc-2026-09-30+nr.1'),
('20001334', '20000822', 3, 'track cycling', 'Track cycling', 'iptc-2026-09-30+nr.1'),
('20001336', '20000822', 3, 'goalball', 'Goalball', 'iptc-2026-09-30+nr.1'),
('20001338', '20000621', 3, 'education policy', 'Education policy', 'iptc-2026-09-30+nr.1'),
('20001340', '20001339', 3, 'mental wellbeing', 'Mental wellbeing', 'iptc-2026-09-30+nr.1'),
('20001341', '20001108', 3, 'regular competition', 'Regular competition', 'iptc-2026-09-30+nr.1'),
('20001342', '20001108', 3, 'playoff championship', 'Playoff championship', 'iptc-2026-09-30+nr.1'),
('20001343', '20001108', 3, 'final game', 'Final game', 'iptc-2026-09-30+nr.1'),
('20001345', '20000696', 3, 'bar and bat mitzvah', 'Bar and bat mitzvah', 'iptc-2026-09-30+nr.1'),
('20001346', '20000696', 3, 'canonisation', 'Canonisation', 'iptc-2026-09-30+nr.1'),
('20001349', '20000657', 3, 'atheism and agnosticism', 'Atheism and agnosticism', 'iptc-2026-09-30+nr.1'),
('20001350', '20000690', 3, 'Eid al-Adha', 'Eid al-Adha', 'iptc-2026-09-30+nr.1'),
('20001352', '20000690', 3, 'Hanukkah', 'Hanukkah', 'iptc-2026-09-30+nr.1'),
('20001354', '20000209', 3, 'healthcare industry', 'Healthcare industry', 'iptc-2026-09-30+nr.1'),
('20001355', '20000446', 3, 'developmental disorder', 'Developmental disorder', 'iptc-2026-09-30+nr.1'),
('20001359', '20000780', 3, 'pregnancy and childbirth', 'Pregnancy and childbirth', 'iptc-2026-09-30+nr.1'),
('20001360', '20000768', 3, 'fraternal and community group', 'Fraternal and community group', 'iptc-2026-09-30+nr.1'),
('20001365', '20000170', 3, 'business reporting and performance', 'Business reporting and performance', 'iptc-2026-09-30+nr.1'),
('20001366', '20000170', 3, 'business restructuring', 'Business restructuring', 'iptc-2026-09-30+nr.1'),
('20001370', '20000209', 3, 'financial service', 'Financial service', 'iptc-2026-09-30+nr.1'),
('20001371', '20000209', 3, 'business service', 'Business service', 'iptc-2026-09-30+nr.1'),
('20001380', '20000574', 3, 'by-election', 'By-election', 'iptc-2026-09-30+nr.1'),
('20001381', '20000574', 3, 'recall election', 'Recall election', 'iptc-2026-09-30+nr.1'),
('20001382', '20000574', 3, 'coalition building', 'Coalition building', 'iptc-2026-09-30+nr.1'),
('20001383', '20000621', 3, 'zoning policy', 'Zoning policy', 'iptc-2026-09-30+nr.1'),
('20001384', '20000593', 3, 'political party', 'Political party', 'iptc-2026-09-30+nr.1'),
('20001385', '20000593', 3, 'political movement and association', 'Political movement and association', 'iptc-2026-09-30+nr.1'),
('20001391', '20000565', 3, 'vegetarianism and veganism', 'Vegetarianism and veganism', 'iptc-2026-09-30+nr.1'),
('20001397', '20000822', 3, 'para sport', 'Para sport', 'iptc-2026-09-30+nr.1'),
('20000006', '20001181', 4, 'film festival', 'Film festival', 'iptc-2026-09-30+nr.1'),
('20000008', '20000007', 4, 'ballet', 'Ballet', 'iptc-2026-09-30+nr.1'),
('20000009', '20000007', 4, 'modern dance', 'Modern dance', 'iptc-2026-09-30+nr.1'),
('20000010', '20000007', 4, 'traditional dance', 'Traditional dance', 'iptc-2026-09-30+nr.1'),
('20000014', '20000013', 4, 'drama (literature)', 'Drama (literature)', 'iptc-2026-09-30+nr.1'),
('20000015', '20000013', 4, 'fiction', 'Fiction', 'iptc-2026-09-30+nr.1'),
('20000016', '20000013', 4, 'non-fiction', 'Non-fiction', 'iptc-2026-09-30+nr.1'),
('20000017', '20000013', 4, 'poetry', 'Poetry', 'iptc-2026-09-30+nr.1'),
('20000019', '20000018', 4, 'musical instrument', 'Musical instrument', 'iptc-2026-09-30+nr.1'),
('20000020', '20000018', 4, 'musical performance', 'Musical performance', 'iptc-2026-09-30+nr.1'),
('20000021', '20000018', 4, 'musical genre', 'Musical genre', 'iptc-2026-09-30+nr.1'),
('20000028', '20000029', 4, 'opera', 'Opera', 'iptc-2026-09-30+nr.1'),
('20000032', '20000031', 4, 'architecture', 'Architecture', 'iptc-2026-09-30+nr.1'),
('20000033', '20000031', 4, 'design (visual arts)', 'Design (visual arts)', 'iptc-2026-09-30+nr.1'),
('20000034', '20000031', 4, 'drawing', 'Drawing', 'iptc-2026-09-30+nr.1'),
('20000035', '20000031', 4, 'painting', 'Painting', 'iptc-2026-09-30+nr.1'),
('20000036', '20000031', 4, 'photography', 'Photography', 'iptc-2026-09-30+nr.1'),
('20000037', '20000031', 4, 'sculpture', 'Sculpture', 'iptc-2026-09-30+nr.1'),
('20000063', '20000062', 4, 'civil war', 'Civil war', 'iptc-2026-09-30+nr.1'),
('20000085', '20000084', 4, 'sex crime', 'Sex crime', 'iptc-2026-09-30+nr.1'),
('20000088', '20000087', 4, 'anti-trust crime', 'Anti-trust crime', 'iptc-2026-09-30+nr.1'),
('20000089', '20000087', 4, 'breach of contract', 'Breach of contract', 'iptc-2026-09-30+nr.1'),
('20000090', '20000087', 4, 'embezzlement', 'Embezzlement', 'iptc-2026-09-30+nr.1'),
('20000091', '20000087', 4, 'insider trading', 'Insider trading', 'iptc-2026-09-30+nr.1'),
('20000092', '20000087', 4, 'restraint of trade', 'Restraint of trade', 'iptc-2026-09-30+nr.1'),
('20000094', '20000093', 4, 'bribery', 'Bribery', 'iptc-2026-09-30+nr.1'),
('20000096', '20000095', 4, 'drug trafficking', 'Drug trafficking', 'iptc-2026-09-30+nr.1'),
('20000102', '20000101', 4, 'gang activity', 'Gang activity', 'iptc-2026-09-30+nr.1'),
('20000108', '20000107', 4, 'appeal (court)', 'Appeal (court)', 'iptc-2026-09-30+nr.1'),
('20000110', '20000107', 4, 'judge', 'Judge', 'iptc-2026-09-30+nr.1'),
('20000111', '20000107', 4, 'trial (court)', 'Trial (court)', 'iptc-2026-09-30+nr.1'),
('20000117', '20000116', 4, 'arbitration and mediation', 'Arbitration and mediation', 'iptc-2026-09-30+nr.1'),
('20000124', '20000122', 4, 'regulations', 'Regulations', 'iptc-2026-09-30+nr.1'),
('20000127', '20000126', 4, 'extradition', 'Extradition', 'iptc-2026-09-30+nr.1'),
('20000128', '20000126', 4, 'international court and tribunal', 'International court and tribunal', 'iptc-2026-09-30+nr.1'),
('20000132', '20000131', 4, 'missing person', 'Missing person', 'iptc-2026-09-30+nr.1'),
('20000142', '20000141', 4, 'nuclear accident and incident', 'Nuclear accident and incident', 'iptc-2026-09-30+nr.1'),
('20000144', '20000143', 4, 'air and space accident and incident', 'Air and space accident and incident', 'iptc-2026-09-30+nr.1'),
('20000145', '20000143', 4, 'maritime accident and incident', 'Maritime accident and incident', 'iptc-2026-09-30+nr.1'),
('20000146', '20000143', 4, 'railway accident and incident', 'Railway accident and incident', 'iptc-2026-09-30+nr.1'),
('20000147', '20000143', 4, 'road accident and incident', 'Road accident and incident', 'iptc-2026-09-30+nr.1'),
('20000152', '20000151', 4, 'drought', 'Drought', 'iptc-2026-09-30+nr.1'),
('20000153', '20000151', 4, 'earthquake', 'Earthquake', 'iptc-2026-09-30+nr.1'),
('20000154', '20000151', 4, 'flood', 'Flood', 'iptc-2026-09-30+nr.1'),
('20000155', '20000151', 4, 'landslide', 'Landslide', 'iptc-2026-09-30+nr.1'),
('20000157', '20000151', 4, 'meteorological disaster', 'Meteorological disaster', 'iptc-2026-09-30+nr.1'),
('20000159', '20000151', 4, 'volcanic eruption', 'Volcanic eruption', 'iptc-2026-09-30+nr.1'),
('20000174', '20000183', 4, 'bankruptcy', 'Bankruptcy', 'iptc-2026-09-30+nr.1'),
('20000176', '20001365', 4, 'credit rating', 'Credit rating', 'iptc-2026-09-30+nr.1'),
('20000178', '20001365', 4, 'corporate earnings', 'Corporate earnings', 'iptc-2026-09-30+nr.1'),
('20000180', '20001365', 4, 'financial statement', 'Financial statement', 'iptc-2026-09-30+nr.1'),
('20000181', '20000199', 4, 'proxy filing', 'Proxy filing', 'iptc-2026-09-30+nr.1'),
('20000182', '20000183', 4, 'financially distressed company', 'Financially distressed company', 'iptc-2026-09-30+nr.1'),
('20000185', '20000199', 4, 'shareholder activity', 'Shareholder activity', 'iptc-2026-09-30+nr.1'),
('20000189', '20000188', 4, 'layoffs and downsizing', 'Layoffs and downsizing', 'iptc-2026-09-30+nr.1'),
('20000190', '20000188', 4, 'executive officer', 'Executive officer', 'iptc-2026-09-30+nr.1'),
('20000193', '20000199', 4, 'annual and special corporate meeting', 'Annual and special corporate meeting', 'iptc-2026-09-30+nr.1'),
('20000194', '20000199', 4, 'annual report', 'Annual report', 'iptc-2026-09-30+nr.1'),
('20000195', '20000199', 4, 'board of directors', 'Board of directors', 'iptc-2026-09-30+nr.1'),
('20000196', '20000192', 4, 'commercial contract', 'Commercial contract', 'iptc-2026-09-30+nr.1'),
('20000197', '20001366', 4, 'company spin-off', 'Company spin-off', 'iptc-2026-09-30+nr.1'),
('20000198', '20000192', 4, 'economic globalisation', 'Economic globalisation', 'iptc-2026-09-30+nr.1'),
('20000200', '20001366', 4, 'joint venture', 'Joint venture', 'iptc-2026-09-30+nr.1'),
('20000201', '20001366', 4, 'leveraged buyout', 'Leveraged buyout', 'iptc-2026-09-30+nr.1'),
('20000203', '20001366', 4, 'management buyout', 'Management buyout', 'iptc-2026-09-30+nr.1'),
('20000204', '20001366', 4, 'merger or acquisition', 'Merger or acquisition', 'iptc-2026-09-30+nr.1'),
('20000205', '20000192', 4, 'new product or service', 'New product or service', 'iptc-2026-09-30+nr.1'),
('20000206', '20000192', 4, 'patent, copyright and trademark', 'Patent, copyright and trademark', 'iptc-2026-09-30+nr.1'),
('20000207', '20000192', 4, 'product recall', 'Product recall', 'iptc-2026-09-30+nr.1'),
('20000208', '20000192', 4, 'research and development', 'Research and development', 'iptc-2026-09-30+nr.1'),
('20000218', '20001354', 4, 'biotechnology business', 'Biotechnology business', 'iptc-2026-09-30+nr.1'),
('20000223', '20001354', 4, 'pharmaceutical', 'Pharmaceutical', 'iptc-2026-09-30+nr.1'),
('20000226', '20000225', 4, 'computer and telecommunications hardware', 'Computer and telecommunications hardware', 'iptc-2026-09-30+nr.1'),
('20000228', '20000225', 4, 'satellite technology', 'Satellite technology', 'iptc-2026-09-30+nr.1'),
('20000230', '20000225', 4, 'semiconductor and electronic component', 'Semiconductor and electronic component', 'iptc-2026-09-30+nr.1'),
('20000231', '20000225', 4, 'software and applications', 'Software and applications', 'iptc-2026-09-30+nr.1'),
('20000233', '20000225', 4, 'telecommunication service', 'Telecommunication service', 'iptc-2026-09-30+nr.1'),
('20000234', '20000225', 4, 'wireless technology', 'Wireless technology', 'iptc-2026-09-30+nr.1'),
('20000242', '20000044', 4, 'restoration', 'Restoration', 'iptc-2026-09-30+nr.1'),
('20000245', '20000243', 4, 'clothing', 'Clothing', 'iptc-2026-09-30+nr.1'),
('20000249', '20000243', 4, 'luxury good', 'Luxury good', 'iptc-2026-09-30+nr.1'),
('20000252', '20001289', 4, 'retail', 'Retail', 'iptc-2026-09-30+nr.1'),
('20000254', '20000243', 4, 'toy and game', 'Toy and game', 'iptc-2026-09-30+nr.1'),
('20000255', '20001289', 4, 'wholesale', 'Wholesale', 'iptc-2026-09-30+nr.1'),
('20000257', '20000256', 4, 'renewable energy', 'Renewable energy', 'iptc-2026-09-30+nr.1'),
('20000258', '20000256', 4, 'coal', 'Coal', 'iptc-2026-09-30+nr.1'),
('20000260', '20001244', 4, 'electricity', 'Electricity', 'iptc-2026-09-30+nr.1'),
('20000265', '20000256', 4, 'nuclear power', 'Nuclear power', 'iptc-2026-09-30+nr.1'),
('20000269', '20001244', 4, 'waste management', 'Waste management', 'iptc-2026-09-30+nr.1'),
('20000270', '20001244', 4, 'water supply', 'Water supply', 'iptc-2026-09-30+nr.1'),
('20000272', '20001370', 4, 'accountancy and auditing', 'Accountancy and auditing', 'iptc-2026-09-30+nr.1'),
('20000273', '20001289', 4, 'auction', 'Auction', 'iptc-2026-09-30+nr.1'),
('20000274', '20001370', 4, 'banking', 'Banking', 'iptc-2026-09-30+nr.1'),
('20000275', '20001371', 4, 'consultancy', 'Consultancy', 'iptc-2026-09-30+nr.1'),
('20000276', '20001371', 4, 'employment agency', 'Employment agency', 'iptc-2026-09-30+nr.1'),
('20000278', '20001354', 4, 'health care provider', 'Health care provider', 'iptc-2026-09-30+nr.1'),
('20000279', '20001370', 4, 'insurance', 'Insurance', 'iptc-2026-09-30+nr.1'),
('20000280', '20001370', 4, 'financial advisory service', 'Financial advisory service', 'iptc-2026-09-30+nr.1'),
('20000282', '20001371', 4, 'legal service', 'Legal service', 'iptc-2026-09-30+nr.1'),
('20000283', '20000192', 4, 'market research', 'Market research', 'iptc-2026-09-30+nr.1'),
('20000284', '20000192', 4, 'market trend', 'Market trend', 'iptc-2026-09-30+nr.1'),
('20000287', '20001370', 4, 'personal finance and investment', 'Personal finance and investment', 'iptc-2026-09-30+nr.1'),
('20000290', '20001371', 4, 'rental service', 'Rental service', 'iptc-2026-09-30+nr.1'),
('20000291', '20001371', 4, 'shipping and postal service', 'Shipping and postal service', 'iptc-2026-09-30+nr.1'),
('20000292', '20001370', 4, 'stock broking', 'Stock broking', 'iptc-2026-09-30+nr.1'),
('20000295', '20000294', 4, 'aerospace', 'Aerospace', 'iptc-2026-09-30+nr.1'),
('20000296', '20000294', 4, 'automotive', 'Automotive', 'iptc-2026-09-30+nr.1'),
('20000297', '20000294', 4, 'defence equipment', 'Defence equipment', 'iptc-2026-09-30+nr.1'),
('20000298', '20000294', 4, 'electrical appliance', 'Electrical appliance', 'iptc-2026-09-30+nr.1'),
('20000299', '20000294', 4, 'heavy engineering', 'Heavy engineering', 'iptc-2026-09-30+nr.1'),
('20000302', '20000294', 4, 'machine manufacturing', 'Machine manufacturing', 'iptc-2026-09-30+nr.1'),
('20000303', '20000294', 4, 'shipbuilding', 'Shipbuilding', 'iptc-2026-09-30+nr.1'),
('20000305', '20000304', 4, 'advertising', 'Advertising', 'iptc-2026-09-30+nr.1'),
('20000306', '20000304', 4, 'books and publishing', 'Books and publishing', 'iptc-2026-09-30+nr.1'),
('20000307', '20000304', 4, 'film industry', 'Film industry', 'iptc-2026-09-30+nr.1'),
('20000308', '20000304', 4, 'music industry', 'Music industry', 'iptc-2026-09-30+nr.1'),
('20000312', '20000304', 4, 'public relations', 'Public relations', 'iptc-2026-09-30+nr.1'),
('20000313', '20000304', 4, 'radio industry', 'Radio industry', 'iptc-2026-09-30+nr.1'),
('20000314', '20000304', 4, 'satellite and cable service', 'Satellite and cable service', 'iptc-2026-09-30+nr.1'),
('20000315', '20000304', 4, 'television industry', 'Television industry', 'iptc-2026-09-30+nr.1'),
('20000317', '20000235', 4, 'building material', 'Building material', 'iptc-2026-09-30+nr.1'),
('20000318', '20000316', 4, 'precious material', 'Precious material', 'iptc-2026-09-30+nr.1'),
('20000324', '20000243', 4, 'beverage and grocery', 'Beverage and grocery', 'iptc-2026-09-30+nr.1'),
('20000325', '20000243', 4, 'furnishings and furniture', 'Furnishings and furniture', 'iptc-2026-09-30+nr.1'),
('20000330', '20000243', 4, 'tobacco and nicotine', 'Tobacco and nicotine', 'iptc-2026-09-30+nr.1'),
('20000332', '20000331', 4, 'casinos and gambling', 'Casinos and gambling', 'iptc-2026-09-30+nr.1'),
('20000333', '20000331', 4, 'hotel and accommodation', 'Hotel and accommodation', 'iptc-2026-09-30+nr.1'),
('20000334', '20000331', 4, 'recreational and sporting goods', 'Recreational and sporting goods', 'iptc-2026-09-30+nr.1'),
('20000335', '20000331', 4, 'restaurant and catering', 'Restaurant and catering', 'iptc-2026-09-30+nr.1'),
('20000336', '20000331', 4, 'tour operator', 'Tour operator', 'iptc-2026-09-30+nr.1'),
('20000338', '20000337', 4, 'air transport', 'Air transport', 'iptc-2026-09-30+nr.1'),
('20000340', '20000337', 4, 'railway transport', 'Railway transport', 'iptc-2026-09-30+nr.1'),
('20000341', '20000337', 4, 'road transport', 'Road transport', 'iptc-2026-09-30+nr.1'),
('20000343', '20000337', 4, 'waterway and maritime transport', 'Waterway and maritime transport', 'iptc-2026-09-30+nr.1'),
('20000352', '20000346', 4, 'consumer confidence', 'Consumer confidence', 'iptc-2026-09-30+nr.1'),
('20000356', '20000346', 4, 'deflation', 'Deflation', 'iptc-2026-09-30+nr.1'),
('20000357', '20000346', 4, 'economic growth', 'Economic growth', 'iptc-2026-09-30+nr.1'),
('20000359', '20000346', 4, 'gross domestic product', 'Gross domestic product', 'iptc-2026-09-30+nr.1'),
('20000360', '20000346', 4, 'industrial production', 'Industrial production', 'iptc-2026-09-30+nr.1'),
('20000361', '20000346', 4, 'inventories', 'Inventories', 'iptc-2026-09-30+nr.1'),
('20000362', '20000346', 4, 'productivity', 'Productivity', 'iptc-2026-09-30+nr.1'),
('20000365', '20000346', 4, 'employment statistics', 'Employment statistics', 'iptc-2026-09-30+nr.1'),
('20000366', '20000346', 4, 'exporting', 'Exporting', 'iptc-2026-09-30+nr.1'),
('20000368', '20000346', 4, 'government debt', 'Government debt', 'iptc-2026-09-30+nr.1'),
('20000369', '20000346', 4, 'importing', 'Importing', 'iptc-2026-09-30+nr.1'),
('20000370', '20000346', 4, 'inflation', 'Inflation', 'iptc-2026-09-30+nr.1'),
('20000371', '20000379', 4, 'interest rates', 'Interest rates', 'iptc-2026-09-30+nr.1'),
('20000374', '20000373', 4, 'trade agreements', 'Trade agreements', 'iptc-2026-09-30+nr.1'),
('20000375', '20000373', 4, 'balance of trade', 'Balance of trade', 'iptc-2026-09-30+nr.1'),
('20000376', '20000373', 4, 'trade dispute', 'Trade dispute', 'iptc-2026-09-30+nr.1'),
('20000377', '20000373', 4, 'trade policy', 'Trade policy', 'iptc-2026-09-30+nr.1'),
('20000380', '20000346', 4, 'mortgages', 'Mortgages', 'iptc-2026-09-30+nr.1'),
('20000383', '20000346', 4, 'recession', 'Recession', 'iptc-2026-09-30+nr.1'),
('20000384', '20000373', 4, 'tariff', 'Tariff', 'iptc-2026-09-30+nr.1'),
('20000387', '20000386', 4, 'energy market', 'Energy market', 'iptc-2026-09-30+nr.1'),
('20000388', '20000386', 4, 'metal', 'Metal', 'iptc-2026-09-30+nr.1'),
('20000393', '20001370', 4, 'loans and lending', 'Loans and lending', 'iptc-2026-09-30+nr.1'),
('20000396', '20000183', 4, 'stocks and securities', 'Stocks and securities', 'iptc-2026-09-30+nr.1'),
('20000449', '20000448', 4, 'epidemic and pandemic', 'Epidemic and pandemic', 'iptc-2026-09-30+nr.1'),
('20000451', '20000448', 4, 'viral disease', 'Viral disease', 'iptc-2026-09-30+nr.1'),
('20000459', '20000458', 4, 'eating disorder', 'Eating disorder', 'iptc-2026-09-30+nr.1'),
('20000460', '20000457', 4, 'obesity', 'Obesity', 'iptc-2026-09-30+nr.1'),
('20000466', '20000465', 4, 'dietary supplement', 'Dietary supplement', 'iptc-2026-09-30+nr.1'),
('20000471', '20000470', 4, 'herbal medicine', 'Herbal medicine', 'iptc-2026-09-30+nr.1'),
('20000472', '20000470', 4, 'holistic medicine', 'Holistic medicine', 'iptc-2026-09-30+nr.1'),
('20000473', '20000470', 4, 'traditional Chinese medicine', 'Traditional Chinese medicine', 'iptc-2026-09-30+nr.1'),
('20000474', '20000470', 4, 'conventional medicine', 'Conventional medicine', 'iptc-2026-09-30+nr.1'),
('20000490', '20000487', 4, 'paediatrics', 'Paediatrics', 'iptc-2026-09-30+nr.1'),
('20000494', '20000500', 4, 'animal disease', 'Animal disease', 'iptc-2026-09-30+nr.1'),
('20000495', '20000507', 4, 'plant disease', 'Plant disease', 'iptc-2026-09-30+nr.1'),
('20000520', '20000518', 4, 'social security', 'Social security', 'iptc-2026-09-30+nr.1'),
('20000530', '20000529', 4, 'labour strike', 'Labour strike', 'iptc-2026-09-30+nr.1'),
('20000541', '20000540', 4, 'board game', 'Board game', 'iptc-2026-09-30+nr.1'),
('20000542', '20000540', 4, 'card game', 'Card game', 'iptc-2026-09-30+nr.1'),
('20000543', '20000540', 4, 'children''s game', 'Children''s game', 'iptc-2026-09-30+nr.1'),
('20000544', '20000540', 4, 'dice game', 'Dice game', 'iptc-2026-09-30+nr.1'),
('20000545', '20000540', 4, 'outdoor game', 'Outdoor game', 'iptc-2026-09-30+nr.1'),
('20000546', '20000540', 4, 'puzzle', 'Puzzle', 'iptc-2026-09-30+nr.1'),
('20000547', '20000540', 4, 'tile game', 'Tile game', 'iptc-2026-09-30+nr.1'),
('20000548', '20000540', 4, 'video game', 'Video game', 'iptc-2026-09-30+nr.1'),
('20000552', '20000551', 4, 'public holiday', 'Public holiday', 'iptc-2026-09-30+nr.1'),
('20000554', '20000553', 4, 'amusement park', 'Amusement park', 'iptc-2026-09-30+nr.1'),
('20000555', '20000553', 4, 'bar', 'Bar', 'iptc-2026-09-30+nr.1'),
('20000556', '20000553', 4, 'cafe', 'Cafe', 'iptc-2026-09-30+nr.1'),
('20000557', '20000553', 4, 'nightclub', 'Nightclub', 'iptc-2026-09-30+nr.1'),
('20000558', '20000553', 4, 'restaurant', 'Restaurant', 'iptc-2026-09-30+nr.1'),
('20000561', '20000560', 4, 'fishing', 'Fishing', 'iptc-2026-09-30+nr.1'),
('20000562', '20000560', 4, 'hunting', 'Hunting', 'iptc-2026-09-30+nr.1'),
('20000566', '20000550', 4, 'automobile enthusiasm', 'Automobile enthusiasm', 'iptc-2026-09-30+nr.1'),
('20000567', '20000550', 4, 'bicycle enthusiasm', 'Bicycle enthusiasm', 'iptc-2026-09-30+nr.1'),
('20000568', '20000550', 4, 'food and drink enthusiasm', 'Food and drink enthusiasm', 'iptc-2026-09-30+nr.1'),
('20000571', '20000550', 4, 'motorcycle enthusiasm', 'Motorcycle enthusiasm', 'iptc-2026-09-30+nr.1'),
('20000599', '20000598', 4, 'armed forces', 'Armed forces', 'iptc-2026-09-30+nr.1'),
('20000602', '20000598', 4, 'military weaponry and equipment', 'Military weaponry and equipment', 'iptc-2026-09-30+nr.1'),
('20000605', '20000598', 4, 'espionage and intelligence', 'Espionage and intelligence', 'iptc-2026-09-30+nr.1'),
('20000616', '20000615', 4, 'lower house (legislature)', 'Lower house (legislature)', 'iptc-2026-09-30+nr.1'),
('20000617', '20000615', 4, 'upper house (legislature)', 'Upper house (legislature)', 'iptc-2026-09-30+nr.1'),
('20000623', '20000345', 4, 'nationalisation', 'Nationalisation', 'iptc-2026-09-30+nr.1'),
('20000624', '20000345', 4, 'privatisation', 'Privatisation', 'iptc-2026-09-30+nr.1'),
('20000625', '20000345', 4, 'state-owned enterprise', 'State-owned enterprise', 'iptc-2026-09-30+nr.1'),
('20000637', '20000636', 4, 'food and drink regulations', 'Food and drink regulations', 'iptc-2026-09-30+nr.1'),
('20000640', '20000639', 4, 'summit meeting', 'Summit meeting', 'iptc-2026-09-30+nr.1'),
('20000641', '20000639', 4, 'treaty', 'Treaty', 'iptc-2026-09-30+nr.1'),
('20000654', '20000653', 4, 'democracy', 'Democracy', 'iptc-2026-09-30+nr.1'),
('20000655', '20000653', 4, 'dictatorship', 'Dictatorship', 'iptc-2026-09-30+nr.1'),
('20000661', '20000659', 4, 'Mormonism', 'Mormonism', 'iptc-2026-09-30+nr.1'),
('20000663', '20000659', 4, 'Christian Orthodoxy', 'Christian Orthodoxy', 'iptc-2026-09-30+nr.1'),
('20000664', '20000659', 4, 'Protestantism', 'Protestantism', 'iptc-2026-09-30+nr.1'),
('20000712', '20000487', 4, 'dentistry', 'Dentistry', 'iptc-2026-09-30+nr.1'),
('20000714', '20000487', 4, 'veterinary medicine', 'Veterinary medicine', 'iptc-2026-09-30+nr.1'),
('20000720', '20000719', 4, 'botany', 'Botany', 'iptc-2026-09-30+nr.1'),
('20000721', '20000719', 4, 'genetics', 'Genetics', 'iptc-2026-09-30+nr.1'),
('20000722', '20000719', 4, 'palaeontology', 'Palaeontology', 'iptc-2026-09-30+nr.1'),
('20000723', '20000719', 4, 'physiology', 'Physiology', 'iptc-2026-09-30+nr.1'),
('20000724', '20000719', 4, 'zoology', 'Zoology', 'iptc-2026-09-30+nr.1'),
('20000732', '20000731', 4, 'electromagnetism', 'Electromagnetism', 'iptc-2026-09-30+nr.1'),
('20000733', '20000731', 4, 'nuclear physics', 'Nuclear physics', 'iptc-2026-09-30+nr.1'),
('20000739', '20000738', 4, 'space exploration', 'Space exploration', 'iptc-2026-09-30+nr.1'),
('20000758', '20000757', 4, 'rocketry', 'Rocketry', 'iptc-2026-09-30+nr.1'),
('20000766', '20000765', 4, 'nanotechnology', 'Nanotechnology', 'iptc-2026-09-30+nr.1'),
('20000785', '20000784', 4, 'abortion', 'Abortion', 'iptc-2026-09-30+nr.1'),
('20000811', '20000810', 4, 'euthanasia', 'Euthanasia', 'iptc-2026-09-30+nr.1'),
('20000813', '20000810', 4, 'suicide', 'Suicide', 'iptc-2026-09-30+nr.1'),
('20000828', '20000827', 4, 'cross-country running', 'Cross-country running', 'iptc-2026-09-30+nr.1'),
('20000829', '20000827', 4, 'decathlon', 'Decathlon', 'iptc-2026-09-30+nr.1'),
('20000830', '20000827', 4, 'discus throw', 'Discus throw', 'iptc-2026-09-30+nr.1'),
('20000831', '20000827', 4, 'hammer throw', 'Hammer throw', 'iptc-2026-09-30+nr.1'),
('20000832', '20000827', 4, 'heptathlon', 'Heptathlon', 'iptc-2026-09-30+nr.1'),
('20000833', '20000827', 4, 'high jump', 'High jump', 'iptc-2026-09-30+nr.1'),
('20000834', '20000827', 4, 'hurdles', 'Hurdles', 'iptc-2026-09-30+nr.1'),
('20000835', '20000827', 4, 'javelin throw', 'Javelin throw', 'iptc-2026-09-30+nr.1'),
('20000836', '20000827', 4, 'long distance running', 'Long distance running', 'iptc-2026-09-30+nr.1'),
('20000837', '20000827', 4, 'long jump', 'Long jump', 'iptc-2026-09-30+nr.1'),
('20000838', '20000827', 4, 'middle distance running', 'Middle distance running', 'iptc-2026-09-30+nr.1'),
('20000840', '20000827', 4, 'pole vault', 'Pole vault', 'iptc-2026-09-30+nr.1'),
('20000841', '20000827', 4, 'race walking', 'Race walking', 'iptc-2026-09-30+nr.1'),
('20000842', '20000827', 4, 'relay running', 'Relay running', 'iptc-2026-09-30+nr.1'),
('20000843', '20000827', 4, 'shot put', 'Shot put', 'iptc-2026-09-30+nr.1'),
('20000844', '20000827', 4, 'sprinting', 'Sprinting', 'iptc-2026-09-30+nr.1'),
('20000845', '20000827', 4, 'triple jump', 'Triple jump', 'iptc-2026-09-30+nr.1'),
('20000891', '20000890', 4, 'icestock sport', 'Icestock sport', 'iptc-2026-09-30+nr.1'),
('20000893', '20000892', 4, 'artistic cycling', 'Artistic cycling', 'iptc-2026-09-30+nr.1'),
('20000895', '20000892', 4, 'bmx racing', 'Bmx racing', 'iptc-2026-09-30+nr.1'),
('20000896', '20000892', 4, 'cycle ball', 'Cycle ball', 'iptc-2026-09-30+nr.1'),
('20000903', '20000892', 4, 'mountain biking', 'Mountain biking', 'iptc-2026-09-30+nr.1'),
('20000914', '20000913', 4, 'platform diving', 'Platform diving', 'iptc-2026-09-30+nr.1'),
('20000915', '20000913', 4, 'springboard diving', 'Springboard diving', 'iptc-2026-09-30+nr.1'),
('20000916', '20000913', 4, 'synchronised diving', 'Synchronised diving', 'iptc-2026-09-30+nr.1'),
('20000917', '20000560', 4, 'scuba diving', 'Scuba diving', 'iptc-2026-09-30+nr.1'),
('20000941', '20000940', 4, 'mini golf', 'Mini golf', 'iptc-2026-09-30+nr.1'),
('20000951', '20000942', 4, 'rhythmic gymnastics', 'Rhythmic gymnastics', 'iptc-2026-09-30+nr.1'),
('20000955', '20000942', 4, 'trampoline', 'Trampoline', 'iptc-2026-09-30+nr.1'),
('20000969', '20001157', 4, 'judo', 'Judo', 'iptc-2026-09-30+nr.1'),
('20000977', '20001157', 4, 'jukendo', 'Jukendo', 'iptc-2026-09-30+nr.1'),
('20000983', '20001157', 4, 'karate', 'Karate', 'iptc-2026-09-30+nr.1'),
('20000984', '20001157', 4, 'kendo', 'Kendo', 'iptc-2026-09-30+nr.1'),
('20000985', '20001157', 4, 'kyudo', 'Kyudo', 'iptc-2026-09-30+nr.1'),
('20001009', '20001157', 4, 'naginata', 'Naginata', 'iptc-2026-09-30+nr.1'),
('20001012', '20001011', 4, 'ski orienteering', 'Ski orienteering', 'iptc-2026-09-30+nr.1'),
('20001025', '20001155', 4, 'roller hockey', 'Roller hockey', 'iptc-2026-09-30+nr.1'),
('20001035', '20001176', 4, 'rugby league', 'Rugby league', 'iptc-2026-09-30+nr.1'),
('20001036', '20001176', 4, 'rugby union', 'Rugby union', 'iptc-2026-09-30+nr.1'),
('20001037', '20001176', 4, 'rugby sevens', 'Rugby sevens', 'iptc-2026-09-30+nr.1'),
('20001057', '20001056', 4, 'alpine skiing', 'Alpine skiing', 'iptc-2026-09-30+nr.1'),
('20001058', '20001056', 4, 'freestyle skiing', 'Freestyle skiing', 'iptc-2026-09-30+nr.1'),
('20001061', '20001056', 4, 'ski jumping', 'Ski jumping', 'iptc-2026-09-30+nr.1'),
('20001077', '20001071', 4, 'marathon swimming', 'Marathon swimming', 'iptc-2026-09-30+nr.1'),
('20001084', '20001157', 4, 'Taekwon-Do', 'Taekwon-Do', 'iptc-2026-09-30+nr.1'),
('20001090', '20001089', 4, 'beach volleyball', 'Beach volleyball', 'iptc-2026-09-30+nr.1'),
('20001102', '20001157', 4, 'wushu', 'Wushu', 'iptc-2026-09-30+nr.1'),
('20001133', '20000029', 4, 'musical', 'Musical', 'iptc-2026-09-30+nr.1'),
('20001134', '20000029', 4, 'operetta', 'Operetta', 'iptc-2026-09-30+nr.1'),
('20001136', '20001371', 4, 'trade show or expo', 'Trade show or expo', 'iptc-2026-09-30+nr.1'),
('20001142', '20000560', 4, 'recreational hiking and climbing', 'Recreational hiking and climbing', 'iptc-2026-09-30+nr.1'),
('20001149', '20001056', 4, 'cross-country skiing', 'Cross-country skiing', 'iptc-2026-09-30+nr.1'),
('20001150', '20001056', 4, 'Nordic combined', 'Nordic combined', 'iptc-2026-09-30+nr.1'),
('20001152', '20000942', 4, 'artistic gymnastics', 'Artistic gymnastics', 'iptc-2026-09-30+nr.1'),
('20001153', '20001056', 4, 'Telemark skiing', 'Telemark skiing', 'iptc-2026-09-30+nr.1'),
('20001156', '20001155', 4, 'skateboarding', 'Skateboarding', 'iptc-2026-09-30+nr.1'),
('20001159', '20000192', 4, 'public contract', 'Public contract', 'iptc-2026-09-30+nr.1'),
('20001160', '20000243', 4, 'handicrafts', 'Handicrafts', 'iptc-2026-09-30+nr.1'),
('20001162', '20001370', 4, 'asset management', 'Asset management', 'iptc-2026-09-30+nr.1'),
('20001163', '20000192', 4, 'client relationship management', 'Client relationship management', 'iptc-2026-09-30+nr.1'),
('20001164', '20001371', 4, 'payment service', 'Payment service', 'iptc-2026-09-30+nr.1'),
('20001166', '20000294', 4, 'railway manufacturing', 'Railway manufacturing', 'iptc-2026-09-30+nr.1'),
('20001167', '20001354', 4, 'medical equipment', 'Medical equipment', 'iptc-2026-09-30+nr.1'),
('20001168', '20000243', 4, 'pet product and service', 'Pet product and service', 'iptc-2026-09-30+nr.1'),
('20001170', '20000337', 4, 'logistics', 'Logistics', 'iptc-2026-09-30+nr.1'),
('20001180', '20000029', 4, 'drama (theatre)', 'Drama (theatre)', 'iptc-2026-09-30+nr.1'),
('20001190', '20000029', 4, 'stand-up comedy', 'Stand-up comedy', 'iptc-2026-09-30+nr.1'),
('20001191', '20000029', 4, 'cabaret', 'Cabaret', 'iptc-2026-09-30+nr.1'),
('20001192', '20001182', 4, 'influencers', 'Influencers', 'iptc-2026-09-30+nr.1'),
('20001194', '20000087', 4, 'accounting crime', 'Accounting crime', 'iptc-2026-09-30+nr.1'),
('20001195', '20000097', 4, 'tax evasion', 'Tax evasion', 'iptc-2026-09-30+nr.1'),
('20001200', '20000131', 4, 'dropped criminal investigation', 'Dropped criminal investigation', 'iptc-2026-09-30+nr.1'),
('20001202', '20000150', 4, 'wildfire', 'Wildfire', 'iptc-2026-09-30+nr.1'),
('20001203', '20000031', 4, 'textile arts', 'Textile arts', 'iptc-2026-09-30+nr.1'),
('20001204', '20000031', 4, 'woodworking', 'Woodworking', 'iptc-2026-09-30+nr.1'),
('20001205', '20000031', 4, 'forging', 'Forging', 'iptc-2026-09-30+nr.1'),
('20001207', '20000256', 4, 'biofuel', 'Biofuel', 'iptc-2026-09-30+nr.1'),
('20001225', '20000487', 4, 'eye care', 'Eye care', 'iptc-2026-09-30+nr.1'),
('20001230', '20000199', 4, 'environmental, social and governance policy (ESG)', 'Environmental, social and governance policy (ESG)', 'iptc-2026-09-30+nr.1'),
('20001231', '20001157', 4, 'mixed martial arts', 'Mixed martial arts', 'iptc-2026-09-30+nr.1'),
('20001241', '20000560', 4, 'horseback riding', 'Horseback riding', 'iptc-2026-09-30+nr.1'),
('20001242', '20000827', 4, 'steeplechase (athletics)', 'Steeplechase (athletics)', 'iptc-2026-09-30+nr.1'),
('20001243', '20000256', 4, 'oil and gas', 'Oil and gas', 'iptc-2026-09-30+nr.1'),
('20001245', '20000235', 4, 'infrastructure projects', 'Infrastructure projects', 'iptc-2026-09-30+nr.1'),
('20001247', '20000550', 4, 'collecting', 'Collecting', 'iptc-2026-09-30+nr.1'),
('20001250', '20000572', 4, 'body modification', 'Body modification', 'iptc-2026-09-30+nr.1'),
('20001255', '20000570', 4, 'home renovation', 'Home renovation', 'iptc-2026-09-30+nr.1'),
('20001256', '20000570', 4, 'interior decoration', 'Interior decoration', 'iptc-2026-09-30+nr.1'),
('20001257', '20000570', 4, 'gardening', 'Gardening', 'iptc-2026-09-30+nr.1'),
('20001258', '20000243', 4, 'consumer electronics', 'Consumer electronics', 'iptc-2026-09-30+nr.1'),
('20001270', '20000551', 4, 'Halloween', 'Halloween', 'iptc-2026-09-30+nr.1'),
('20001274', '20000784', 4, 'contraception', 'Contraception', 'iptc-2026-09-30+nr.1'),
('20001279', '20000355', 4, 'cryptocurrency', 'Cryptocurrency', 'iptc-2026-09-30+nr.1'),
('20001287', '20000107', 4, 'supreme and high court', 'Supreme and high court', 'iptc-2026-09-30+nr.1'),
('20001291', '20001244', 4, 'heating and cooling', 'Heating and cooling', 'iptc-2026-09-30+nr.1'),
('20001292', '20000345', 4, 'economic development incentive', 'Economic development incentive', 'iptc-2026-09-30+nr.1'),
('20001293', '20000304', 4, 'streaming service', 'Streaming service', 'iptc-2026-09-30+nr.1'),
('20001294', '20000183', 4, 'crowdfunding', 'Crowdfunding', 'iptc-2026-09-30+nr.1'),
('20001295', '20000192', 4, 'outsourcing', 'Outsourcing', 'iptc-2026-09-30+nr.1'),
('20001298', '20000763', 4, 'artificial intelligence', 'Artificial intelligence', 'iptc-2026-09-30+nr.1'),
('20001308', '20001157', 4, 'krav maga', 'Krav maga', 'iptc-2026-09-30+nr.1'),
('20001310', '20001157', 4, 'kickboxing', 'Kickboxing', 'iptc-2026-09-30+nr.1'),
('20001311', '20001157', 4, 'sambo (martial art)', 'Sambo (martial art)', 'iptc-2026-09-30+nr.1'),
('20001315', '20000553', 4, 'zoo', 'Zoo', 'iptc-2026-09-30+nr.1'),
('20001318', '20000500', 4, 'pest and pest control', 'Pest and pest control', 'iptc-2026-09-30+nr.1'),
('20001329', '20000851', 4, '3x3 basketball', '3x3 basketball', 'iptc-2026-09-30+nr.1'),
('20001330', '20000877', 4, 'canoe slalom', 'Canoe slalom', 'iptc-2026-09-30+nr.1'),
('20001331', '20000877', 4, 'canoe sprint', 'Canoe sprint', 'iptc-2026-09-30+nr.1'),
('20001332', '20000892', 4, 'bmx freestyle', 'Bmx freestyle', 'iptc-2026-09-30+nr.1'),
('20001333', '20000892', 4, 'road cycling', 'Road cycling', 'iptc-2026-09-30+nr.1'),
('20001335', '20001065', 4, 'football 5-a-side', 'Football 5-a-side', 'iptc-2026-09-30+nr.1'),
('20001344', '20000659', 4, 'Catholicism', 'Catholicism', 'iptc-2026-09-30+nr.1'),
('20001347', '20000677', 4, 'Shia Islam', 'Shia Islam', 'iptc-2026-09-30+nr.1'),
('20001348', '20000677', 4, 'Sunni Islam', 'Sunni Islam', 'iptc-2026-09-30+nr.1'),
('20001351', '20000679', 4, 'Hasidism', 'Hasidism', 'iptc-2026-09-30+nr.1'),
('20001353', '20000151', 4, 'tsunami', 'Tsunami', 'iptc-2026-09-30+nr.1'),
('20001356', '20000458', 4, 'depression', 'Depression', 'iptc-2026-09-30+nr.1'),
('20001357', '20000458', 4, 'anxiety and stress', 'Anxiety and stress', 'iptc-2026-09-30+nr.1'),
('20001362', '20000337', 4, 'public transport', 'Public transport', 'iptc-2026-09-30+nr.1'),
('20001363', '20000337', 4, 'taxi and ride-hailing', 'Taxi and ride-hailing', 'iptc-2026-09-30+nr.1'),
('20001364', '20000337', 4, 'shared transport', 'Shared transport', 'iptc-2026-09-30+nr.1'),
('20001367', '20000235', 4, 'commercial real estate', 'Commercial real estate', 'iptc-2026-09-30+nr.1'),
('20001368', '20000235', 4, 'residential real estate', 'Residential real estate', 'iptc-2026-09-30+nr.1'),
('20001369', '20000304', 4, 'podcast', 'Podcast', 'iptc-2026-09-30+nr.1'),
('20001372', '20000304', 4, 'news industry', 'News industry', 'iptc-2026-09-30+nr.1'),
('20001375', '20000518', 4, 'profit sharing', 'Profit sharing', 'iptc-2026-09-30+nr.1'),
('20001376', '20000183', 4, 'corporate bond', 'Corporate bond', 'iptc-2026-09-30+nr.1'),
('20001379', '20000911', 4, 'breaking (breakdance)', 'Breaking (breakdance)', 'iptc-2026-09-30+nr.1'),
('20001386', '20000653', 4, 'communism', 'Communism', 'iptc-2026-09-30+nr.1'),
('20001387', '20000653', 4, 'democratic socialism', 'Democratic socialism', 'iptc-2026-09-30+nr.1'),
('20001388', '20000653', 4, 'theocracy', 'Theocracy', 'iptc-2026-09-30+nr.1'),
('20001389', '20000653', 4, 'absolute monarchy', 'Absolute monarchy', 'iptc-2026-09-30+nr.1'),
('20001390', '20001056', 4, 'ski mountaineering', 'Ski mountaineering', 'iptc-2026-09-30+nr.1'),
('20001392', '20000553', 4, 'park and playground', 'Park and playground', 'iptc-2026-09-30+nr.1'),
('20001393', '20001065', 4, 'futsal', 'Futsal', 'iptc-2026-09-30+nr.1'),
('20001394', '20001065', 4, 'beach soccer', 'Beach soccer', 'iptc-2026-09-30+nr.1'),
('20001395', '20000217', 4, 'pesticide and herbicide', 'Pesticide and herbicide', 'iptc-2026-09-30+nr.1'),
('20001396', '20001371', 4, 'physical security', 'Physical security', 'iptc-2026-09-30+nr.1'),
('20000022', '20000021', 5, 'classical music', 'Classical music', 'iptc-2026-09-30+nr.1'),
('20000023', '20000021', 5, 'country music', 'Country music', 'iptc-2026-09-30+nr.1'),
('20000024', '20000021', 5, 'folk music', 'Folk music', 'iptc-2026-09-30+nr.1'),
('20000025', '20000021', 5, 'jazz music', 'Jazz music', 'iptc-2026-09-30+nr.1'),
('20000026', '20000021', 5, 'popular music', 'Popular music', 'iptc-2026-09-30+nr.1'),
('20000027', '20000021', 5, 'rock and roll music', 'Rock and roll music', 'iptc-2026-09-30+nr.1'),
('20000112', '20000111', 5, 'pre-trial', 'Pre-trial', 'iptc-2026-09-30+nr.1'),
('20000114', '20000111', 5, 'litigation', 'Litigation', 'iptc-2026-09-30+nr.1'),
('20000123', '20000124', 5, 'antitrust regulations', 'Antitrust regulations', 'iptc-2026-09-30+nr.1'),
('20000134', '20000111', 5, 'sentencing (criminal)', 'Sentencing (criminal)', 'iptc-2026-09-30+nr.1'),
('20000156', '20000155', 5, 'avalanche', 'Avalanche', 'iptc-2026-09-30+nr.1'),
('20000158', '20000157', 5, 'windstorms', 'Windstorms', 'iptc-2026-09-30+nr.1'),
('20000175', '20000396', 5, 'stock buyback', 'Stock buyback', 'iptc-2026-09-30+nr.1'),
('20000177', '20000396', 5, 'corporate dividends', 'Corporate dividends', 'iptc-2026-09-30+nr.1'),
('20000186', '20000396', 5, 'stock activity', 'Stock activity', 'iptc-2026-09-30+nr.1'),
('20000187', '20000396', 5, 'stock flotation', 'Stock flotation', 'iptc-2026-09-30+nr.1'),
('20000246', '20000252', 5, 'department store', 'Department store', 'iptc-2026-09-30+nr.1'),
('20000247', '20000252', 5, 'online shopping', 'Online shopping', 'iptc-2026-09-30+nr.1'),
('20000253', '20000252', 5, 'specialty store', 'Specialty store', 'iptc-2026-09-30+nr.1'),
('20000259', '20001243', 5, 'diesel fuel', 'Diesel fuel', 'iptc-2026-09-30+nr.1'),
('20000263', '20001243', 5, 'natural gas', 'Natural gas', 'iptc-2026-09-30+nr.1'),
('20000268', '20001243', 5, 'petrol', 'Petrol', 'iptc-2026-09-30+nr.1'),
('20000395', '20000396', 5, 'derivatives', 'Derivatives', 'iptc-2026-09-30+nr.1'),
('20000452', '20000451', 5, 'HIV and AIDS', 'HIV and AIDS', 'iptc-2026-09-30+nr.1'),
('20000600', '20000599', 5, 'veterans'' affairs', 'Veterans'' affairs', 'iptc-2026-09-30+nr.1'),
('20000734', '20000733', 5, 'particle physics', 'Particle physics', 'iptc-2026-09-30+nr.1'),
('20000812', '20000811', 5, 'assisted suicide', 'Assisted suicide', 'iptc-2026-09-30+nr.1'),
('20001145', '20000599', 5, 'military service', 'Military service', 'iptc-2026-09-30+nr.1'),
('20001184', '20000021', 5, 'hip hop', 'Hip hop', 'iptc-2026-09-30+nr.1'),
('20001185', '20000021', 5, 'r&b', 'R&b', 'iptc-2026-09-30+nr.1'),
('20001186', '20000021', 5, 'heavy metal', 'Heavy metal', 'iptc-2026-09-30+nr.1'),
('20001187', '20000021', 5, 'dance band music', 'Dance band music', 'iptc-2026-09-30+nr.1'),
('20001188', '20000021', 5, 'electronic dance music', 'Electronic dance music', 'iptc-2026-09-30+nr.1'),
('20001189', '20000021', 5, 'children''s music', 'Children''s music', 'iptc-2026-09-30+nr.1'),
('20001201', '20000147', 5, 'wildlife traffic accident', 'Wildlife traffic accident', 'iptc-2026-09-30+nr.1'),
('20001208', '20000257', 5, 'geothermal power', 'Geothermal power', 'iptc-2026-09-30+nr.1'),
('20001209', '20000257', 5, 'solar power', 'Solar power', 'iptc-2026-09-30+nr.1'),
('20001210', '20000257', 5, 'hydroelectric power', 'Hydroelectric power', 'iptc-2026-09-30+nr.1'),
('20001211', '20000257', 5, 'wind power', 'Wind power', 'iptc-2026-09-30+nr.1'),
('20001251', '20001250', 5, 'tattooing', 'Tattooing', 'iptc-2026-09-30+nr.1'),
('20001252', '20001250', 5, 'piercing', 'Piercing', 'iptc-2026-09-30+nr.1'),
('20001253', '20000568', 5, 'cooking and baking', 'Cooking and baking', 'iptc-2026-09-30+nr.1'),
('20001254', '20000568', 5, 'beer, wine and spirits', 'Beer, wine and spirits', 'iptc-2026-09-30+nr.1'),
('20001267', '20000552', 5, 'Midsummer', 'Midsummer', 'iptc-2026-09-30+nr.1'),
('20001268', '20000552', 5, 'National day', 'National day', 'iptc-2026-09-30+nr.1'),
('20001269', '20000552', 5, 'New year', 'New year', 'iptc-2026-09-30+nr.1'),
('20001280', '20000157', 5, 'hurricane', 'Hurricane', 'iptc-2026-09-30+nr.1'),
('20001296', '20000252', 5, 'shopping mall', 'Shopping mall', 'iptc-2026-09-30+nr.1'),
('20001297', '20000252', 5, 'shopping district and high street', 'Shopping district and high street', 'iptc-2026-09-30+nr.1'),
('20000135', '20000134', 6, 'capital punishment', 'Capital punishment', 'iptc-2026-09-30+nr.1'),
('20000136', '20000134', 6, 'fine (penalty)', 'Fine (penalty)', 'iptc-2026-09-30+nr.1'),
('20000137', '20000134', 6, 'prison', 'Prison', 'iptc-2026-09-30+nr.1'),
('20001198', '20000134', 6, 'court-ordered psychiatric treatment', 'Court-ordered psychiatric treatment', 'iptc-2026-09-30+nr.1'),
('20001199', '20000134', 6, 'suspended sentence', 'Suspended sentence', 'iptc-2026-09-30+nr.1');

-- 2. Labels -----------------------------------------------------------------------------------

create table public.item_topics (
  item_id uuid not null references public.items (id) on delete cascade,
  model public.topic_model not null,
  -- Null for news (shared by all readers); the newsletter's reader for newsletters.
  owner_id uuid references auth.users (id) on delete cascade,
  status text not null check (status in ('labelled', 'no_topic', 'failed')),
  main_path text[] not null default '{}' check (cardinality(main_path) <= 6),
  second_path text[] check (second_path is null or cardinality(second_path) between 1 and 6),
  facets text[] not null default '{}' check (cardinality(facets) <= 4),
  codes text[] generated always as (main_path || coalesce(second_path, '{}') || facets) stored,
  model_version text not null check (length(model_version) between 1 and 60),
  failures smallint not null default 0 check (failures between 0 and 5),
  labelled_at timestamptz not null default now(),
  primary key (item_id, model),
  check ((status = 'labelled') = (cardinality(main_path) > 0))
);
create index item_topics_codes_idx on public.item_topics using gin (codes);
create index item_topics_owner_idx on public.item_topics (owner_id) where owner_id is not null;
alter table public.item_topics enable row level security;
revoke all on table public.item_topics from anon, authenticated;
grant select on public.item_topics to authenticated;
create policy item_topics_select on public.item_topics for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));

create table public.item_section_topics (
  item_id uuid not null references public.items (id) on delete cascade,
  model public.topic_model not null,
  section_index smallint not null check (section_index between 0 and 500),
  owner_id uuid not null references auth.users (id) on delete cascade,
  anchor text not null check (length(anchor) <= 200),
  main_path text[] not null default '{}' check (cardinality(main_path) <= 6),
  second_path text[] check (second_path is null or cardinality(second_path) between 1 and 6),
  weight real not null check (weight between 0 and 1),
  primary key (item_id, model, section_index)
);
create index item_section_topics_owner_idx on public.item_section_topics (owner_id);
alter table public.item_section_topics enable row level security;
revoke all on table public.item_section_topics from anon, authenticated;
grant select on public.item_section_topics to authenticated;
create policy item_section_topics_select on public.item_section_topics for select to authenticated
  using (owner_id = (select auth.uid()));

-- Story vectors: the worker's working set, service role only (RLS on, no policies).
create table public.topic_vectors (
  item_id uuid not null references public.items (id) on delete cascade,
  model public.topic_model not null,
  section_index smallint not null default -1 check (section_index between -1 and 500),
  owner_id uuid references auth.users (id) on delete cascade,
  vector real[] not null check (cardinality(vector) between 8 and 4096),
  created_at timestamptz not null default now(),
  primary key (item_id, model, section_index)
);
create index topic_vectors_created_idx on public.topic_vectors (model, created_at);
alter table public.topic_vectors enable row level security;
revoke all on table public.topic_vectors from anon, authenticated;

create table public.topic_corrections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  section_index smallint check (section_index between 0 and 500),
  model public.topic_model not null,
  model_version text not null check (length(model_version) between 1 and 60),
  old_main text[] not null default '{}',
  old_second text[],
  -- Null means "None of these fit".
  picked_code text references public.topics (code),
  created_at timestamptz not null default now()
);
create index topic_corrections_item_idx on public.topic_corrections (item_id, owner_id, created_at desc);
create index topic_corrections_created_idx on public.topic_corrections (created_at);
alter table public.topic_corrections enable row level security;
revoke all on table public.topic_corrections from anon, authenticated;
grant select, delete on public.topic_corrections to authenticated;
create policy topic_corrections_select on public.topic_corrections for select to authenticated
  using (owner_id = (select auth.uid()));
-- Undo: a reader may take back their own correction within 10 minutes.
create policy topic_corrections_delete on public.topic_corrections for delete to authenticated
  using (owner_id = (select auth.uid()) and created_at > now() - interval '10 minutes');

-- 3. Story groups -----------------------------------------------------------------------------

create table public.story_groups (
  id uuid primary key default gen_random_uuid(),
  model public.topic_model not null,
  model_version text not null check (length(model_version) between 1 and 60),
  first_time timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.story_groups enable row level security;
revoke all on table public.story_groups from anon, authenticated;
grant select on public.story_groups to authenticated;
create policy story_groups_select on public.story_groups for select to authenticated using (true);

create table public.story_group_items (
  group_id uuid not null references public.story_groups (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  model public.topic_model not null,
  similarity real not null check (similarity between -1 and 1.0001),
  primary key (group_id, item_id),
  unique (item_id, model)
);
create index story_group_items_group_idx on public.story_group_items (group_id);
alter table public.story_group_items enable row level security;
revoke all on table public.story_group_items from anon, authenticated;
grant select on public.story_group_items to authenticated;
create policy story_group_items_select on public.story_group_items for select to authenticated
  using (true);

create table public.story_group_sections (
  group_id uuid not null references public.story_groups (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  section_index smallint not null check (section_index between 0 and 500),
  owner_id uuid not null references auth.users (id) on delete cascade,
  similarity real not null check (similarity between -1 and 1.0001),
  primary key (group_id, item_id, section_index)
);
create index story_group_sections_owner_idx on public.story_group_sections (owner_id, group_id);
alter table public.story_group_sections enable row level security;
revoke all on table public.story_group_sections from anon, authenticated;
grant select on public.story_group_sections to authenticated;
create policy story_group_sections_select on public.story_group_sections for select to authenticated
  using (owner_id = (select auth.uid()));

create table public.story_group_fixes (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  group_id uuid not null references public.story_groups (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, item_id)
);
create index story_group_fixes_group_idx on public.story_group_fixes (group_id);
alter table public.story_group_fixes enable row level security;
revoke all on table public.story_group_fixes from anon, authenticated;
grant select, insert, delete on public.story_group_fixes to authenticated;
create policy story_group_fixes_select on public.story_group_fixes for select to authenticated
  using (owner_id = (select auth.uid()));
create policy story_group_fixes_insert on public.story_group_fixes for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.story_group_items g where g.group_id = story_group_fixes.group_id
        and g.item_id = story_group_fixes.item_id
    )
  );
create policy story_group_fixes_delete on public.story_group_fixes for delete to authenticated
  using (owner_id = (select auth.uid()));

-- 4. The feed views gain topics and story columns (added at the end) ---------------------------

-- Is this item in the reader's feed as shown (a followed outlet, not hidden)? Used for fold counts.
create function public.story_member_visible(p_item uuid) returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.items i
    join public.reader_sources rs on rs.source_id = i.source_id and rs.owner_id = (select auth.uid())
    where i.id = p_item
      and not exists (
        select 1 from public.reader_hidden_items h
        where h.item_id = i.id and h.owner_id = (select auth.uid())
      )
      and not exists (
        select 1 from public.story_group_fixes f
        where f.item_id = i.id and f.owner_id = (select auth.uid())
      )
  );
$$;
grant execute on function public.story_member_visible(uuid) to authenticated;

create or replace view public.reader_items with (security_invoker = true) as
select
  i.id,
  i.feed_time,
  to_jsonb(i) as item,
  (s.item_id is not null) as is_read,
  s.read_at,
  i.source_id,
  i.sender_id,
  (case i.platform
    when 'news' then coalesce(src.name, '')
    when 'newsletter' then coalesce(ns.display_name, ns.address, '')
    else coalesce(i.author_handle, '')
  end)::text as source_name,
  (case i.platform
    when 'news' then 'outlet'
    when 'newsletter' then 'newsletter'
    else 'bluesky'
  end)::text as source_kind,
  (i.source_id is not null and rs.source_id is null) as hidden,
  (case when i.platform = 'news' then l.avatar_url end)::text as source_avatar_url,
  (case when i.platform = 'newsletter' then (
    select jsonb_agg(
      jsonb_build_object('url', f.url, 'storage_path', ni.storage_path, 'width', f.width, 'height', f.height)
      order by f.position)
    from public.newsletter_featured_images f
    left join public.newsletter_images ni on ni.id = f.image_id
    where f.item_id = i.id
  ) end) as featured_images,
  (hi.item_id is not null) as item_hidden,
  rk.rank_time,
  sv.created_at as saved_at,
  (i.platform <> 'newsletter' or coalesce(ns.status = 'approved', false)) as sender_followed,
  -- Spec 113: topic and facet codes for the shown model; the reader's newest correction wins.
  (case
    when tc.item_id is not null then
      (case when tc.picked_code is null then '{}'::text[] else public.topic_ancestors(tc.picked_code) end)
      || coalesce(tt.facets, '{}')
    else coalesce(tt.codes, '{}')
  end) as topics,
  sg.group_id as story_group_id,
  (case when sg.group_id is null then 0 else (
    select count(*)::int from public.story_group_items g2
    where g2.group_id = sg.group_id and g2.item_id <> i.id
      and public.story_member_visible(g2.item_id)
  ) end) as story_others,
  (sg.group_id is not null and exists (
    select 1 from public.story_group_items g3
    join public.item_ranks r3 on r3.item_id = g3.item_id
    where g3.group_id = sg.group_id and g3.item_id <> i.id
      and (r3.rank_time, g3.item_id) > (rk.rank_time, i.id)
      and public.story_member_visible(g3.item_id)
  )) as story_folded
from public.items i
left join public.reader_item_state s
  on s.item_id = i.id and s.owner_id = (select auth.uid())
left join public.sources src on src.id = i.source_id
left join public.newsletter_senders ns on ns.id = i.sender_id
left join public.source_logos() l on l.source_id = i.source_id
left join public.reader_sources rs
  on rs.source_id = i.source_id and rs.owner_id = (select auth.uid())
left join public.reader_hidden_items hi
  on hi.item_id = i.id and hi.owner_id = (select auth.uid())
left join public.reader_saved_items sv
  on sv.item_id = i.id and sv.owner_id = (select auth.uid())
join public.item_ranks rk on rk.item_id = i.id
left join public.item_topics tt
  on tt.item_id = i.id and tt.model = (select public.topic_shown_model())
left join lateral (
  select c.item_id, c.picked_code from public.topic_corrections c
  where c.item_id = i.id and c.owner_id = (select auth.uid()) and c.section_index is null
    and c.model = (select public.topic_shown_model())
  order by c.created_at desc
  limit 1
) tc on true
left join public.story_group_items sg
  on sg.item_id = i.id and sg.model = (select public.topic_shown_model())
  and not exists (
    select 1 from public.story_group_fixes fx
    where fx.item_id = i.id and fx.owner_id = (select auth.uid())
  )
where i.platform in ('news', 'newsletter', 'bluesky');

create or replace view public.feed_items with (security_invoker = true) as
select
  r.id, r.feed_time, r.item, r.is_read, r.read_at, r.source_id, r.sender_id, r.source_name,
  r.source_kind, r.hidden, r.source_avatar_url, r.featured_images, r.item_hidden, r.rank_time,
  r.saved_at, r.sender_followed, r.topics, r.story_group_id, r.story_others, r.story_folded
from public.reader_items r
where r.sender_followed;

create or replace view public.saved_items with (security_invoker = true) as
select
  r.id, r.feed_time, r.item, r.is_read, r.read_at, r.source_id, r.sender_id, r.source_name,
  r.source_kind, r.hidden, r.source_avatar_url, r.featured_images, r.item_hidden, r.rank_time,
  r.saved_at, r.sender_followed, r.topics, r.story_group_id, r.story_others, r.story_folded
from public.reader_items r
where r.saved_at is not null;

-- 5. Reader functions --------------------------------------------------------------------------

-- The topic bar: children of p_parent (top level when null) among the reader's visible feed items
-- from the last 7 days, plus facets under p_parent; a folded item counts with its lead, once.
create function public.feed_topic_counts(p_parent text default null)
returns table (code text, reader_name text, items integer)
language sql
stable
security invoker
set search_path = ''
as $$
  with recent as (
    select f.id, f.topics from public.feed_items f
    where f.feed_time > now() - interval '7 days'
      and not f.hidden and not f.item_hidden and not f.story_folded
      and cardinality(f.topics) > 0
  ),
  codes as (
    select distinct r.id, u.code from recent r cross join lateral unnest(r.topics) as u(code)
    where p_parent is null or p_parent = any(r.topics)
  )
  select c.code, t.reader_name, count(*)::int
  from codes c join public.topics t on t.code = c.code
  where (p_parent is null and t.parent_code is null) or t.parent_code = p_parent
  group by c.code, t.reader_name
  union all
  select c.code,
    (case c.code
      when 'facet:sport-level:pro' then 'Pro'
      when 'facet:sport-level:college' then 'College'
      when 'facet:sport-level:high-school' then 'High school'
      when 'facet:region:middle-east' then 'Middle East'
      when 'facet:region:europe' then 'Europe'
      when 'facet:region:asia' then 'Asia'
      when 'facet:region:latin-america' then 'Latin America'
      when 'facet:region:africa' then 'Africa'
      when 'facet:region:canada' then 'Canada'
      when 'facet:region:oceania' then 'Oceania'
      else c.code end),
    count(*)::int
  from codes c
  where p_parent is not null and c.code like 'facet:%'
    and (c.code not like 'facet:sport-level:%' or p_parent = '15000000')
  group by c.code
  having c.code like 'facet:sport-level:%' or count(*) >= 3
  order by 3 desc, 2;
$$;
revoke all on function public.feed_topic_counts(text) from public, anon;
grant execute on function public.feed_topic_counts(text) to authenticated;

-- Wrong topic…: records what the reader saw and what they picked (null = none of these fit).
create function public.correct_topic(p_item uuid, p_code text, p_section smallint default null)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  shown public.topic_model := public.topic_shown_model();
  label public.item_topics%rowtype;
  section public.item_section_topics%rowtype;
  new_id uuid;
begin
  if not exists (select 1 from public.reader_items r where r.id = p_item) then
    raise exception 'item not found' using errcode = 'P0002';
  end if;
  if p_code is not null and not exists (select 1 from public.topics t where t.code = p_code) then
    raise exception 'unknown topic' using errcode = '22023';
  end if;
  select * into label from public.item_topics t where t.item_id = p_item and t.model = shown;
  if p_section is not null then
    select * into section from public.item_section_topics t
    where t.item_id = p_item and t.model = shown and t.section_index = p_section;
  end if;
  insert into public.topic_corrections
    (owner_id, item_id, section_index, model, model_version, old_main, old_second, picked_code)
  values (
    (select auth.uid()), p_item, p_section, shown,
    coalesce(label.model_version, 'unlabelled'),
    coalesce(case when p_section is null then label.main_path else section.main_path end, '{}'),
    case when p_section is null then label.second_path else section.second_path end,
    p_code
  )
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.correct_topic(uuid, text, smallint) from public, anon;
grant execute on function public.correct_topic(uuid, text, smallint) to authenticated;
grant insert on public.topic_corrections to authenticated;
create policy topic_corrections_insert on public.topic_corrections for insert to authenticated
  with check (owner_id = (select auth.uid()));

-- 6. Worker functions (service role only) ------------------------------------------------------

-- Items from the last p_since that need labels from this model: none yet, or failed under fewer
-- than 5 tries. Newest stored first (new items lead each run, backfill follows).
create function public.topic_work_queue(
  p_model public.topic_model, p_version text, p_since timestamptz, p_limit integer
)
returns table (
  id uuid, platform text, owner_id uuid, source_id uuid, feed_time timestamptz,
  title text, description text, failures smallint
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.platform::text, i.owner_id, i.source_id, i.feed_time, i.title, i.description,
    coalesce(t.failures, 0::smallint)
  from public.items i
  left join public.item_topics t on t.item_id = i.id and t.model = p_model
  where i.platform in ('news', 'newsletter')
    and i.created_at >= p_since
    and (t.item_id is null or (t.status = 'failed' and t.failures < 5))
  order by i.created_at desc, i.id
  limit greatest(least(p_limit, 5000), 0);
$$;
revoke all on function public.topic_work_queue(public.topic_model, text, timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.topic_work_queue(public.topic_model, text, timestamptz, integer)
  to service_role;

-- News story vectors since p_since with their outlet, time and group.
create function public.topic_recent_news(p_model public.topic_model, p_since timestamptz)
returns table (
  item_id uuid, source_id uuid, feed_time timestamptz, vector real[], group_id uuid,
  group_first_time timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select v.item_id, i.source_id, i.feed_time, v.vector, g.group_id, sg.first_time
  from public.topic_vectors v
  join public.items i on i.id = v.item_id
  left join public.story_group_items g on g.item_id = v.item_id and g.model = p_model
  left join public.story_groups sg on sg.id = g.group_id
  where v.model = p_model and v.section_index = -1 and i.platform = 'news'
    and i.feed_time >= p_since;
$$;
revoke all on function public.topic_recent_news(public.topic_model, timestamptz)
  from public, anon, authenticated;
grant execute on function public.topic_recent_news(public.topic_model, timestamptz) to service_role;

-- 7. The private bucket for model bundles (no policies: service role only) ----------------------

insert into storage.buckets (id, name, public)
values ('topic-models', 'topic-models', false)
on conflict (id) do nothing;
