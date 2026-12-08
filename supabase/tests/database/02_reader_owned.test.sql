begin;
select plan(23);
-- The local seed holds fake rows; these tests run on an empty database inside the transaction.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@example.test');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled)
  values ('10000000-0000-4000-8000-000000000001', 'example', 'Example', 'https://example.test', 'example.test', false);
insert into public.items (id, platform, external_id, url, title, source_id)
  values ('30000000-0000-4000-8000-000000000001', 'news', 'g1', 'https://example.test/1', 'One', '10000000-0000-4000-8000-000000000001');
insert into public.gmail_accounts (owner_id, email) values ('00000000-0000-4000-8000-0000000000a1', 'a@example.test');
insert into public.bluesky_follows (id, owner_id, did, handle) values
  ('40000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'did:plc:abc', 'abc.test');
insert into public.newsletter_senders (id, owner_id, address, detected_as) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'news@letter.test', 'substack');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);

-- reader_sources
select lives_ok($$insert into public.reader_sources (owner_id, source_id) values ('00000000-0000-4000-8000-0000000000a1','10000000-0000-4000-8000-000000000001')$$, 'owner follows a source');
select throws_ok($$insert into public.reader_sources (owner_id, source_id) values ('00000000-0000-4000-8000-0000000000b2','10000000-0000-4000-8000-000000000001')$$, '42501', null, 'cannot follow a source for someone else');
-- read state
select lives_ok($$insert into public.reader_item_state (owner_id, item_id) values ('00000000-0000-4000-8000-0000000000a1','30000000-0000-4000-8000-000000000001')$$, 'owner marks an item read');
select throws_ok($$insert into public.reader_item_state (owner_id, item_id) values ('00000000-0000-4000-8000-0000000000b2','30000000-0000-4000-8000-000000000001')$$, '42501', null, 'cannot mark read for someone else');
-- settings
select lives_ok($$insert into public.reader_settings (owner_id, theme) values ('00000000-0000-4000-8000-0000000000a1','eink')$$, 'owner saves settings');
select throws_ok($$insert into public.reader_settings (owner_id, theme) values ('00000000-0000-4000-8000-0000000000a1','neon')$$, '23514', null, 'unknown theme refused');
-- gmail, sender, follows: readers read, and change only decisions
select is((select count(*)::int from public.gmail_accounts), 1, 'owner reads gmail account');
select throws_ok($$update public.gmail_accounts set email = 'x@example.test'$$, '42501', null, 'owner cannot edit gmail account');
select is((select count(*)::int from public.newsletter_senders), 1, 'owner reads senders');
select throws_ok($$update public.newsletter_senders set address = 'z@letter.test'$$, '42501', null, 'owner cannot change a sender address');
select lives_ok($$update public.newsletter_senders set status = 'approved'$$, 'owner approves a sender');
select lives_ok($$update public.bluesky_follows set selected = true$$, 'owner selects a follow');
select throws_ok($$update public.bluesky_follows set handle = 'q.test'$$, '42501', null, 'owner cannot edit follow facts');
select lives_ok($$insert into public.bluesky_accounts (owner_id, handle, did) values ('00000000-0000-4000-8000-0000000000a1','me.test','did:plc:me')$$, 'owner links Bluesky');
-- google token metadata only
select throws_ok($$select vault_secret_id from public.google_tokens$$, '42501', null, 'token secret id is not selectable');

-- the other reader sees none of it
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b2"}', true);
select is((select count(*)::int from public.reader_sources), 0, 'other reader sees no followed sources');
select is((select count(*)::int from public.reader_item_state), 0, 'other reader sees no read state');
select is((select count(*)::int from public.reader_settings), 0, 'other reader sees no settings');
select is((select count(*)::int from public.gmail_accounts), 0, 'other reader sees no gmail account');
select is((select count(*)::int from public.newsletter_senders), 0, 'other reader sees no senders');
select is((select count(*)::int from public.bluesky_follows), 0, 'other reader sees no follows');
select is((select count(*)::int from public.bluesky_accounts), 0, 'other reader sees no Bluesky account');
select is((select count(*)::int from (select 1 from public.reader_sources where owner_id = '00000000-0000-4000-8000-0000000000a1') s), 0, 'filtering by someone else''s id still returns nothing');
reset role;

select * from finish();
rollback;
