begin;
select plan(47);
-- Spec 100 (#186): readers save their own newsletters. reader_saved_items is owner-only; feed_items
-- and saved_items say saved_at; stopping following a sender keeps the saved ones (constitution
-- VIII 4.1.0), out of the feed but on Saved; unsaving a kept one deletes it; disconnecting Gmail
-- deletes everything. Saving never touches read state, hiding or the Gmail sync queue.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'one@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'two@example.test');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled, active) values
  ('10000000-0000-4000-8000-000000000001', 'one', 'Outlet One', 'https://one.test', 'one.test', false, true);
insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'daily@l.test', 'Sample Daily', 'other', 'approved'),
  ('50000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000a1', 'weekly@l.test', 'Sample Weekly', 'other', 'approved'),
  ('50000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000000a2', 'other@l.test', 'Other Letter', 'other', 'approved');
insert into public.items (id, platform, external_id, url, title, source_id, published_at) values
  ('30000000-0000-4000-8000-000000000001', 'news', 'n1', 'https://one.test/1', 'Story', '10000000-0000-4000-8000-000000000001', now() - interval '1 hour');
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-000000000002', 'newsletter', 'd1', 'https://l.test/d1', 'Daily one', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '2 hours'),
  ('30000000-0000-4000-8000-000000000003', 'newsletter', 'd2', 'https://l.test/d2', 'Daily two', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '3 hours'),
  ('30000000-0000-4000-8000-000000000004', 'newsletter', 'w1', 'https://l.test/w1', 'Weekly one', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000002', now() - interval '4 hours'),
  ('30000000-0000-4000-8000-000000000005', 'newsletter', 'o1', 'https://l.test/o1', 'Other one', '00000000-0000-4000-8000-0000000000a2', '50000000-0000-4000-8000-000000000003', now() - interval '5 hours');
insert into public.items (id, platform, external_id, url, title, author_did, author_handle, post_kind) values
  ('30000000-0000-4000-8000-000000000006', 'bluesky', 'at://x/6', 'https://bsky.app/6', 'A post', 'did:plc:one', 'one.test', 'original');
insert into public.reader_sources (owner_id, source_id) values
  ('00000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-000000000001');

-- the table and views
select has_table('public', 'reader_saved_items', 'reader_saved_items exists');
select col_is_pk('public', 'reader_saved_items', array['owner_id', 'item_id'], 'one mark per reader and newsletter');
select is((select relrowsecurity from pg_class where oid = 'public.reader_saved_items'::regclass), true, 'row-level security is on');
select has_view('public', 'saved_items', 'saved_items exists');
select has_column('public', 'feed_items', 'saved_at', 'feed_items.saved_at exists');
select has_column('public', 'feed_items', 'sender_followed', 'feed_items.sender_followed exists');
select has_index('public', 'reader_saved_items', 'reader_saved_items_order_idx', 'the Saved page has its index');

set local role anon;
select throws_ok($$select count(*) from public.reader_saved_items$$, '42501', null, 'anon cannot read saved marks');
select throws_ok($$select count(*) from public.saved_items$$, '42501', null, 'anon cannot read the Saved page');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select lives_ok($$insert into public.reader_saved_items (owner_id, item_id, created_at) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000003', now() - interval '10 minutes')$$, 'a reader saves a newsletter');
select lives_ok($$insert into public.reader_saved_items (owner_id, item_id) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000004')$$, 'a reader saves another');
-- Spec 108: news can be saved too; Bluesky posts cannot.
select lives_ok($$insert into public.reader_saved_items (owner_id, item_id) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000001')$$, 'a reader saves a news article');
select throws_ok($$insert into public.reader_saved_items (owner_id, item_id) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000006')$$, '42501', null, 'a Bluesky post cannot be saved');
select throws_ok($$insert into public.reader_saved_items (owner_id, item_id) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000005')$$, '42501', null, 'another reader''s newsletter cannot be saved');
select throws_ok($$insert into public.reader_saved_items (owner_id, item_id) values
  ('00000000-0000-4000-8000-0000000000a2', '30000000-0000-4000-8000-000000000002')$$, '42501', null, 'a reader cannot save for someone else');
select throws_ok($$update public.reader_saved_items set created_at = now()$$, '42501', null, 'marks cannot be updated');

-- what the views say
select ok((select saved_at is not null from public.feed_items where id = '30000000-0000-4000-8000-000000000003'), 'a saved newsletter has its saved time in the feed');
select ok((select saved_at is null from public.feed_items where id = '30000000-0000-4000-8000-000000000002'), 'an unsaved one has none');
select is(array(select id::text from public.saved_items order by saved_at desc, id desc),
  array['30000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000003'], 'Saved lists only saved ones (news included), latest saved first');
select is((select sender_followed from public.saved_items where id = '30000000-0000-4000-8000-000000000001'), true, 'a saved news article is never a kept one');
select is((select source_kind from public.saved_items where id = '30000000-0000-4000-8000-000000000001'), 'outlet', 'it shows as news on Saved');
select is((select count(*) from public.reader_item_state), 0::bigint, 'saving marks nothing read');
select is((select count(*) from public.reader_hidden_items), 0::bigint, 'saving hides nothing');
reset role;
select is((select count(*) from public.gmail_sync_changes), 0::bigint, 'saving queues no Gmail change');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select ok((select bool_and(sender_followed) from public.feed_items), 'every feed entry is from a followed sender or not a newsletter');

-- another reader
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a2"}', true);
select is((select count(*) from public.reader_saved_items), 0::bigint, 'another reader sees none of my marks');
select is((select count(*) from public.saved_items), 0::bigint, 'another reader''s Saved page is empty');
select lives_ok($$delete from public.reader_saved_items where item_id = '30000000-0000-4000-8000-000000000003'$$, 'a delete by another reader runs');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select is((select count(*) from public.reader_saved_items), 3::bigint, '...and removes none of my marks');

-- stopping following keeps the saved ones
update public.newsletter_senders set status = 'rejected' where id = '50000000-0000-4000-8000-000000000001';
select is((select count(*) from public.items where sender_id = '50000000-0000-4000-8000-000000000001'), 1::bigint, 'stopping following deletes only the unsaved newsletters');
select ok(exists (select 1 from public.items where id = '30000000-0000-4000-8000-000000000003'), 'the saved one is kept');
select ok(not exists (select 1 from public.feed_items where id = '30000000-0000-4000-8000-000000000003'), 'the kept one leaves the feed');
select is((select sender_followed from public.saved_items where id = '30000000-0000-4000-8000-000000000003'), false, 'Saved says its sender is no longer followed');
select is((select source_name from public.saved_items where id = '30000000-0000-4000-8000-000000000003'), 'Sample Daily', 'it keeps its sender''s name');
select ok(not exists (select 1 from public.feed_unread_counts() where sender_id = '50000000-0000-4000-8000-000000000001'), 'a stopped sender has no row in the counts');

-- unsaving
select lives_ok($$delete from public.reader_saved_items where item_id = '30000000-0000-4000-8000-000000000004'$$, 'a reader unsaves a newsletter');
select ok(exists (select 1 from public.feed_items where id = '30000000-0000-4000-8000-000000000004'), 'unsaving a followed one keeps it in the feed');
select lives_ok($$delete from public.reader_saved_items where item_id = '30000000-0000-4000-8000-000000000003'$$, 'a reader unsaves a kept newsletter');
select ok(not exists (select 1 from public.items where id = '30000000-0000-4000-8000-000000000003'), 'unsaving a kept one deletes it');

-- unsaving news deletes nothing, even when its outlet is hidden
select lives_ok($$delete from public.reader_saved_items where item_id = '30000000-0000-4000-8000-000000000001'$$, 'a reader unsaves a news article');
select ok(exists (select 1 from public.items where id = '30000000-0000-4000-8000-000000000001'), 'unsaving news deletes nothing');
reset role;
select is((select count(*) from public.reader_saved_items where item_id = '30000000-0000-4000-8000-000000000001'), 0::bigint, 'the news mark is gone');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);

-- undoing an approval keeps saved ones too
select lives_ok($$insert into public.reader_saved_items (owner_id, item_id) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000004')$$, 'saved again');
update public.newsletter_senders set status = 'pending' where id = '50000000-0000-4000-8000-000000000002';
select ok(exists (select 1 from public.saved_items where id = '30000000-0000-4000-8000-000000000004'), 'undoing an approval keeps the saved one');

-- disconnecting Gmail deletes everything, saved or not
select lives_ok($$select public.disconnect_gmail()$$, 'the reader disconnects Gmail');
select is((select count(*) from public.items where owner_id = '00000000-0000-4000-8000-0000000000a1'), 0::bigint, 'disconnecting deletes kept newsletters');
reset role;
select is((select count(*) from public.reader_saved_items where owner_id = '00000000-0000-4000-8000-0000000000a1'), 0::bigint, '...and their marks');

select * from finish();
rollback;
