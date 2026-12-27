begin;
select plan(42);
-- Spec 123: short-link services learned from outlets' accounts, skipped links, reading a week again.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('12300000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin123@example.test'),
  ('12300000-0000-4000-8000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'reader123@example.test');
insert into public.admins (user_id) values ('12300000-0000-4000-8000-0000000000a1');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled) values
  ('12310000-0000-4000-8000-000000000001', 'one', 'Outlet One', 'https://one.test', 'one.test', false),
  ('12310000-0000-4000-8000-000000000002', 'two', 'Outlet Two', 'https://two.test', 'two.test', false);
insert into public.source_accounts (id, source_id, did, handle, evidence, checked_at) values
  ('12320000-0000-4000-8000-000000000001', '12310000-0000-4000-8000-000000000001', 'did:plc:one', 'one.test', 'domain_handle', now()),
  ('12320000-0000-4000-8000-000000000011', '12310000-0000-4000-8000-000000000001', 'did:plc:oneb', 'sports.one.test', 'domain_handle', now()),
  ('12320000-0000-4000-8000-000000000002', '12310000-0000-4000-8000-000000000002', 'did:plc:two', 'two.test', 'domain_handle', now());

-- structure and starting set
select results_eq($$select host::text, kind::text from public.short_link_services order by host$$,
  $$values ('bit.ly', 'general'), ('bloom.bg', 'own'), ('buff.ly', 'general'), ('chicagotrib.net', 'own'),
    ('mrf.lu', 'general'), ('nyti.ms', 'own'), ('on.wsj.com', 'own'), ('theatln.tc', 'own'),
    ('trib.al', 'general'), ('visitlink.me', 'general'), ('wapo.st', 'own')$$,
  'the 11 services on the old list are the starting set');
select col_is_null('public', 'source_accounts', 'reread_requested_at', 'an account need not be read again');
select throws_ok($$insert into public.short_link_services (host, kind) values ('https://x.test', 'own')$$, '23514', null, 'a service is a bare host');
select throws_ok($$insert into public.short_link_services (host, kind) values ('localhost', 'own')$$, '23514', null, 'a host has a dot');
select throws_ok($$insert into public.short_link_services (host, kind) values ('x.test', 'shared')$$, '23514', null, 'a kind is own or general');
select throws_ok($$insert into public.outlet_short_links (source_id, host, links) values
  ('12310000-0000-4000-8000-000000000001', 'x.test', array['a', 'b', 'c', 'd'])$$, '23514', null, 'at most three links are tried');
select throws_ok($$insert into public.outlet_short_links (source_id, host, state) values
  ('12310000-0000-4000-8000-000000000001', 'x.test', 'maybe')$$, '23514', null, 'the state is one of three');
select throws_ok($$insert into public.outlet_short_links (source_id, host, state, check_requested_at) values
  ('12310000-0000-4000-8000-000000000001', 'x.test', 'set_aside', now())$$, '23514', null, 'only an address being checked has a request');
select throws_ok($$insert into public.skipped_links (uri, account_id, url, site, reason, posted_at) values
  ('at://did:plc:one/app.bsky.feed.post/a', '12320000-0000-4000-8000-000000000001', 'https://x.test/a', 'x.test', 'repost', now())$$,
  '23514', null, 'only link reasons are recorded');
select throws_ok($$insert into public.skipped_links (uri, account_id, url, site, reason, posted_at) values
  ('at://did:plc:one/app.bsky.feed.post/a', '12320000-0000-4000-8000-000000000001', 'https://x.test/a', '', 'off_domain', now())$$,
  '23514', null, 'a skipped link names its site');
select hasnt_column('public', 'skipped_links', 'text', 'a skipped post keeps no text');

-- learning
select lives_ok($$select public.learn_short_link_service('12310000-0000-4000-8000-000000000001', 'sho.test', 'https://sho.test/a', false, false)$$, 'a service is learned');
select results_eq($$select kind::text from public.short_link_services where host = 'sho.test'$$, $$values ('own')$$, 'one outlet makes it that outlet''s own');
select results_eq($$select state::text, links from public.outlet_short_links where host = 'sho.test'$$,
  $$values ('confirmed', array['https://sho.test/a'])$$, 'it is confirmed for the outlet, with the link that showed it');
select is((select count(*)::int from public.source_accounts where reread_requested_at is not null), 0, 'nothing is read again unless asked');
select lives_ok($$select public.learn_short_link_service('12310000-0000-4000-8000-000000000001', 'sho.test', 'https://sho.test/b', false, true)$$, 'learning again is harmless');
select results_eq($$select handle from public.source_accounts where reread_requested_at is not null order by handle$$,
  $$values ('one.test'), ('sports.one.test')$$, 'every account of that outlet, and no other, is read again');
select is((select kind::text from public.short_link_services where host = 'sho.test'), 'own', 'one outlet twice is still one outlet');
select public.learn_short_link_service('12310000-0000-4000-8000-000000000002', 'sho.test', 'https://sho.test/c', false, false);
select is((select kind::text from public.short_link_services where host = 'sho.test'), 'general', 'a second outlet makes it general');
select public.learn_short_link_service('12310000-0000-4000-8000-000000000002', 'gen.test', 'https://gen.test/c', true, false);
select is((select kind::text from public.short_link_services where host = 'gen.test'), 'general', 'a service on the reviewed general list is general at once');

-- a changed domain
update public.source_accounts set reread_requested_at = null;
update public.sources set name = 'Outlet 2' where slug = 'two';
select is((select count(*)::int from public.source_accounts where reread_requested_at is not null), 0, 'a new name reads nothing again');
update public.sources set domain = 'two-new.test' where slug = 'two';
select results_eq($$select handle from public.source_accounts where reread_requested_at is not null$$, $$values ('two.test')$$, 'a new domain reads the outlet''s week again');

-- the week's numbers
insert into public.outlet_short_links (source_id, host, state, links) values
  ('12310000-0000-4000-8000-000000000001', 'dlvr.test', 'set_aside', array['https://dlvr.test/1']);
insert into public.skipped_links (uri, account_id, url, site, reason, posted_at) values
  ('at://did:plc:one/app.bsky.feed.post/s1', '12320000-0000-4000-8000-000000000001', 'https://dlvr.test/1', 'dlvr.test', 'off_domain', now() - interval '1 day'),
  ('at://did:plc:one/app.bsky.feed.post/s2', '12320000-0000-4000-8000-000000000001', 'https://dlvr.test/2', 'dlvr.test', 'unresolved_link', now() - interval '2 days'),
  ('at://did:plc:one/app.bsky.feed.post/s3', '12320000-0000-4000-8000-000000000001', 'https://other.test/3', 'other.test', 'off_domain', now() - interval '3 days'),
  ('at://did:plc:one/app.bsky.feed.post/old', '12320000-0000-4000-8000-000000000001', 'https://other.test/4', 'other.test', 'off_domain', now() - interval '8 days'),
  ('at://did:plc:two/app.bsky.feed.post/t1', '12320000-0000-4000-8000-000000000002', 'https://other.test/5', 'other.test', 'off_domain', now());
select public.ingest_news_posts(jsonb_build_array(jsonb_build_object(
  'source_id', '12310000-0000-4000-8000-000000000001', 'account_id', '12320000-0000-4000-8000-000000000001',
  'author_did', 'did:plc:one', 'url', 'https://one.test/story', 'title', 'Story',
  'uri', 'at://did:plc:one/app.bsky.feed.post/k1', 'posted_at', now() - interval '1 hour', 'counts_read_at', now())));

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"12300000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select results_eq($$select handle, link_posts::int, links_skipped::int, skipped_site, site_check from public.admin_accounts() order by handle$$,
  $$values ('one.test', 4, 3, 'dlvr.test', 'unconfirmed'), ('sports.one.test', 0, 0, null, null), ('two.test', 1, 1, 'other.test', null)$$,
  'an administrator sees the past week''s link posts, the skipped ones and where most went');
select results_eq($$select slug, short_links from public.admin_sources() order by slug$$,
  $$values ('one', array['sho.test']), ('two', array['gen.test', 'sho.test'])$$, 'an outlet lists its confirmed services');
select is((select count(*)::int from public.admin_short_link_services()), 13, 'an administrator lists every known service');

-- check again
select lives_ok($$select public.admin_check_short_link('12310000-0000-4000-8000-000000000001', 'dlvr.test')$$, 'an administrator asks for another check');
select is((select site_check from public.admin_accounts() where handle = 'one.test'), 'requested', 'and sees that it was asked for');
select throws_ok($$select public.admin_check_short_link('12310000-0000-4000-8000-000000000001', 'sho.test')$$, 'P0002', null, 'a confirmed service needs no check');
select throws_ok($$select public.admin_check_short_link('12310000-0000-4000-8000-000000000001', 'none.test')$$, 'P0002', null, 'an unknown address cannot be checked');

-- nobody else
select set_config('request.jwt.claims', '{"sub":"12300000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
select throws_ok($$select * from public.admin_accounts()$$, '42501', null, 'a reader cannot list accounts');
select throws_ok($$select * from public.admin_sources()$$, '42501', null, 'a reader cannot list outlets');
select throws_ok($$select * from public.admin_short_link_services()$$, '42501', null, 'a reader cannot list services');
select throws_ok($$select public.admin_check_short_link('12310000-0000-4000-8000-000000000001', 'dlvr.test')$$, '42501', null, 'a reader cannot ask for a check');
select throws_ok($$select * from public.short_link_services$$, '42501', null, 'a reader cannot read services');
select throws_ok($$select * from public.outlet_short_links$$, '42501', null, 'a reader cannot read what is known about an address');
select throws_ok($$select * from public.skipped_links$$, '42501', null, 'a reader cannot read skipped links');
select throws_ok($$select public.learn_short_link_service('12310000-0000-4000-8000-000000000001', 'x.test', 'https://x.test/a', false, false)$$, '42501', null, 'a reader cannot teach a service');
set local role anon;
select throws_ok($$select * from public.admin_short_link_services()$$, '42501', null, 'anon cannot list services');
select throws_ok($$select * from public.skipped_links$$, '42501', null, 'anon cannot read skipped links');

reset role;
select results_eq($$select state::text, cardinality(links), check_requested_at is not null from public.outlet_short_links where host = 'dlvr.test'$$,
  $$values ('checking', 0, true)$$, 'another check starts with a fresh limit');
delete from public.sources where slug = 'one';
select is((select count(*)::int from public.outlet_short_links where host = 'dlvr.test'), 0, 'an outlet takes what is known about its addresses with it');
select is((select count(*)::int from public.skipped_links), 1, 'and its skipped links');

select * from finish();
rollback;
