begin;
select plan(52);
-- Spec 089: the reader's app stores a newly approved sender's mail through these functions.
delete from public.items;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000089a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'reader@example.test'),
  ('00000000-0000-4000-8000-0000000089a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'other@example.test');
insert into public.gmail_accounts (owner_id, email) values
  ('00000000-0000-4000-8000-0000000089a1', 'reader@example.test'),
  ('00000000-0000-4000-8000-0000000089a2', 'other@example.test');
update public.gmail_accounts set needs_reconnect_since = now() where owner_id = '00000000-0000-4000-8000-0000000089a2';
insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status) values
  ('89000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000089a1', 'letters@n.test', 'Letters', 'other', 'approved'),
  ('89000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000089a1', 'waiting@n.test', 'Waiting', 'other', 'pending'),
  ('89000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000089a2', 'theirs@n.test', 'Theirs', 'other', 'approved');

-- schema
select has_table('public', 'approval_fetches', 'approval_fetches exists');
select has_function('public', 'start_approval_fetch', array['uuid'], 'start_approval_fetch exists');
select has_function('public', 'store_approval_letter',
  array['uuid', 'text', 'text', 'text', 'timestamp with time zone', 'text', 'text', 'integer'], 'store_approval_letter exists');
select has_function('public', 'note_approval_image',
  array['uuid', 'uuid', 'integer', 'text', 'text', 'integer', 'integer', 'integer'], 'note_approval_image exists');
select has_function('public', 'save_approval_featured', array['uuid', 'uuid', 'jsonb'], 'save_approval_featured exists');
select has_function('public', 'finish_approval_fetch', array['uuid', 'text', 'integer', 'text'], 'finish_approval_fetch exists');
select ok(not has_function_privilege('anon', 'public.start_approval_fetch(uuid)', 'execute'), 'anon cannot start a fetch');
select ok(not has_function_privilege('authenticated', 'public.approval_fetch_for_write(uuid)', 'execute'), 'the helper is not callable');

-- starting
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000089a1"}', true);
select throws_ok($$select public.start_approval_fetch('89000000-0000-4000-8000-0000000000c2')$$, '22023', 'sender-not-approved', 'a waiting sender cannot be fetched');
select throws_ok($$select public.start_approval_fetch('89000000-0000-4000-8000-0000000000c3')$$, '22023', 'sender-not-approved', 'another reader''s sender cannot be fetched');
select set_config('test.first', public.start_approval_fetch('89000000-0000-4000-8000-0000000000c1')::text, true);
select set_config('test.fetch', public.start_approval_fetch('89000000-0000-4000-8000-0000000000c1')::text, true);
select results_eq($$select state, stop_reason from public.approval_fetches where id = current_setting('test.first')::uuid$$,
  $$values ('stopped'::text, 'replaced'::text)$$, 'a second start replaces the first');
select results_eq($$select state, checked, stored from public.approval_fetches where id = current_setting('test.fetch')::uuid$$,
  $$values ('running'::text, 0, 0)$$, 'the new fetch is running');
select throws_ok($$insert into public.approval_fetches (owner_id, sender_id) values ('00000000-0000-4000-8000-0000000089a1', '89000000-0000-4000-8000-0000000000c1')$$,
  '42501', null, 'readers cannot write the table directly');

-- storing letters
select isnt(public.store_approval_letter(current_setting('test.fetch')::uuid, '18c0ffee01', 'Monday letter', 'First line',
  '2026-12-10T12:00:00Z', 'Letters@N.test', '<p>Hello</p>', 1), null, 'a letter is stored');
select results_eq($$select platform::text, url::text, title, description, owner_id, published_at from public.items where external_id = '18c0ffee01'$$,
  $$values ('newsletter'::text, 'https://mail.google.com/mail/u/0/#all/18c0ffee01'::text, 'Monday letter'::text, 'First line'::text,
    '00000000-0000-4000-8000-0000000089a1'::uuid, '2026-12-10T12:00:00Z'::timestamptz)$$, 'the item has the worker''s fields');
select results_eq($$select html, size_bytes, preview_version::int, featured_checked_at is null from public.newsletter_bodies$$,
  $$values ('<p>Hello</p>'::text, 12, 1, true)$$, 'its body is stored with the preview rules version');
select is((select count(*)::int from public.feed_items where sender_id = '89000000-0000-4000-8000-0000000000c1' and not is_read), 1, 'it arrives unread');
select is(public.store_approval_letter(current_setting('test.fetch')::uuid, '18c0ffee01', 'Monday letter', null,
  now(), 'letters@n.test', '<p>Hello</p>', 1), null, 'the same Gmail message again is skipped');
select is((select stored from public.approval_fetches where id = current_setting('test.fetch')::uuid), 1, 'only new letters are counted');
select throws_ok($$select public.store_approval_letter(current_setting('test.fetch')::uuid, '18c0ffee02', 'x', null, now(), 'someone@else.test', '<p></p>', 1)$$,
  '22023', 'not-this-sender', 'mail from another address is refused');
select throws_ok($$select public.store_approval_letter(current_setting('test.fetch')::uuid, '../x', 'x', null, now(), 'letters@n.test', '<p></p>', 1)$$,
  '22023', 'bad-message-id', 'a strange message id is refused');
select throws_ok($$select public.store_approval_letter(current_setting('test.fetch')::uuid, '18c0ffee03', 'x', null, now(), 'letters@n.test', repeat('a', 2 * 1024 * 1024 + 1), 1)$$,
  '22023', 'body-too-large', 'a body over 2 MiB is refused');
select throws_ok($$select public.store_approval_letter(current_setting('test.first')::uuid, '18c0ffee04', 'x', null, now(), 'letters@n.test', '<p></p>', 1)$$,
  '22023', 'fetch-not-running', 'a replaced fetch cannot store');

-- pictures attached to the email
select set_config('test.item', (select id::text from public.items where external_id = '18c0ffee01'), true);
select throws_ok($$select public.note_approval_image(current_setting('test.fetch')::uuid, current_setting('test.item')::uuid, 1, 'image/png', 'logo', 100, 600, 300)$$,
  '22023', 'image-not-uploaded', 'a picture must be uploaded first');
select lives_ok($$insert into storage.objects (bucket_id, name) values ('newsletter-images', '00000000-0000-4000-8000-0000000089a1/' || current_setting('test.item') || '/1')$$,
  'the reader uploads under their own folder for their own letter');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('newsletter-images', '00000000-0000-4000-8000-0000000089a2/' || current_setting('test.item') || '/1')$$,
  '42501', null, 'not under another reader''s folder');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('newsletter-images', '00000000-0000-4000-8000-0000000089a1/89000000-0000-4000-8000-00000000dead/1')$$,
  '42501', null, 'not for a letter they do not have');
select set_config('test.image', public.note_approval_image(current_setting('test.fetch')::uuid, current_setting('test.item')::uuid, 1, 'image/png', 'logo', 100, 600, 300)::text, true);
select results_eq($$select storage_path, content_id, width, height from public.newsletter_images$$,
  $$values ('00000000-0000-4000-8000-0000000089a1/' || current_setting('test.item') || '/1', 'logo'::text, 600, 300)$$, 'the picture row is stored with its size');
select throws_ok($$select public.note_approval_image(current_setting('test.fetch')::uuid, current_setting('test.item')::uuid, 0, 'image/png', null, 1, 1, 1)$$,
  '22023', 'bad-image', 'picture numbers start at 1');
select throws_ok($$select public.note_approval_image(current_setting('test.fetch')::uuid, '89000000-0000-4000-8000-00000000dead', 1, 'image/png', null, 1, 1, 1)$$,
  '22023', 'not-this-fetch', 'only letters of this fetch''s sender');

-- featured pictures
select lives_ok($$select public.save_approval_featured(current_setting('test.fetch')::uuid, current_setting('test.item')::uuid,
  jsonb_build_array(jsonb_build_object('url', 'https://cdn.n.test/hero.jpg', 'width', 1200, 'height', 800),
    jsonb_build_object('image_id', current_setting('test.image'), 'width', 600, 'height', 300)))$$, 'the chosen pictures are saved');
select results_eq($$select position::int, url, width from public.newsletter_featured_images order by position$$,
  $$values (1, 'https://cdn.n.test/hero.jpg'::text, 1200), (2, null::text, 600)$$, 'in order');
select is((select featured_checked_at is not null from public.newsletter_bodies), true, 'the letter is marked checked');
select throws_ok($$select public.save_approval_featured(current_setting('test.fetch')::uuid, current_setting('test.item')::uuid,
  '[{"url":"https://a.test/1","width":400,"height":300},{"url":"https://a.test/2","width":400,"height":300},{"url":"https://a.test/3","width":400,"height":300},{"url":"https://a.test/4","width":400,"height":300}]')$$,
  '22023', 'bad-pictures', 'at most 3 pictures');
select throws_ok($$select public.save_approval_featured(current_setting('test.fetch')::uuid, current_setting('test.item')::uuid,
  '[{"image_id":"89000000-0000-4000-8000-00000000dead","width":400,"height":300}]')$$,
  '22023', 'bad-pictures', 'a picture must belong to the letter');

-- finishing
select throws_ok($$select public.finish_approval_fetch(current_setting('test.fetch')::uuid, 'running', 1, null)$$, '22023', 'bad-finish', 'running is not a finish');
select throws_ok($$select public.finish_approval_fetch(current_setting('test.fetch')::uuid, 'done', 1, 'because')$$, '22023', 'bad-finish', 'only known reasons');
select lives_ok($$select public.finish_approval_fetch(current_setting('test.fetch')::uuid, 'done', 7, null)$$, 'the fetch finishes');
select results_eq($$select state, checked, stored, finished_at is not null from public.approval_fetches where id = current_setting('test.fetch')::uuid$$,
  $$values ('done'::text, 7, 1, true)$$, 'with its counts');
select throws_ok($$select public.finish_approval_fetch(current_setting('test.fetch')::uuid, 'failed', 1, 'error')$$, '22023', 'fetch-not-running', 'once');

-- another reader sees nothing, and cannot start without a connected Gmail
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000089a2"}', true);
select is((select count(*)::int from public.approval_fetches), 0, 'readers see only their own fetches');
select throws_ok($$select public.start_approval_fetch('89000000-0000-4000-8000-0000000000c3')$$, '22023', 'gmail-not-connected', 'a reader waiting to reconnect cannot fetch');

-- undo: approved to waiting deletes the mail and stops the fetch
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000089a1"}', true);
select set_config('test.undo', public.start_approval_fetch('89000000-0000-4000-8000-0000000000c1')::text, true);
update public.newsletter_senders set status = 'pending' where id = '89000000-0000-4000-8000-0000000000c1';
select is((select count(*)::int from public.items where sender_id = '89000000-0000-4000-8000-0000000000c1'), 0, 'undoing an approval deletes its mail');
select results_eq($$select state, stop_reason from public.approval_fetches where id = current_setting('test.undo')::uuid$$,
  $$values ('stopped'::text, 'undone'::text)$$, 'and stops its fetch');

-- rejecting an approved sender stops its fetch as rejected
update public.newsletter_senders set status = 'approved' where id = '89000000-0000-4000-8000-0000000000c1';
select set_config('test.reject', public.start_approval_fetch('89000000-0000-4000-8000-0000000000c1')::text, true);
update public.newsletter_senders set status = 'rejected' where id = '89000000-0000-4000-8000-0000000000c1';
select results_eq($$select state, stop_reason from public.approval_fetches where id = current_setting('test.reject')::uuid$$,
  $$values ('stopped'::text, 'rejected'::text)$$, 'rejecting stops the fetch as rejected');

-- an abandoned fetch (app closed) can no longer write
update public.newsletter_senders set status = 'approved' where id = '89000000-0000-4000-8000-0000000000c1';
select set_config('test.old', public.start_approval_fetch('89000000-0000-4000-8000-0000000000c1')::text, true);
reset role;
update public.approval_fetches set started_at = now() - interval '11 minutes' where id = current_setting('test.old')::uuid;
set local role authenticated;
select throws_ok($$select public.store_approval_letter(current_setting('test.old')::uuid, '18c0ffee09', 'x', null, now(), 'letters@n.test', '<p></p>', 1)$$,
  '22023', 'fetch-not-running', 'a fetch older than 10 minutes cannot store');
select lives_ok($$select public.finish_approval_fetch(current_setting('test.old')::uuid, 'stopped', 0, 'time')$$, 'but can still be finished');

-- a Gmail connection that needs reconnecting stops writes (FR-010a)
select set_config('test.recon', public.start_approval_fetch('89000000-0000-4000-8000-0000000000c1')::text, true);
reset role;
update public.gmail_accounts set needs_reconnect_since = now() where owner_id = '00000000-0000-4000-8000-0000000089a1';
set local role authenticated;
select throws_ok($$select public.store_approval_letter(current_setting('test.recon')::uuid, '18c0ffee12', 'x', null, now(), 'letters@n.test', '<p></p>', 1)$$,
  '22023', 'gmail-not-connected', 'a reader who must reconnect Gmail cannot store');
reset role;
update public.gmail_accounts set needs_reconnect_since = null where owner_id = '00000000-0000-4000-8000-0000000089a1';
set local role authenticated;
select lives_ok($$select public.finish_approval_fetch(current_setting('test.recon')::uuid, 'failed', 0, 'error')$$, 'that fetch can still be finished');

-- disconnecting Gmail and signing out end a running fetch (the database refuses its writes)
select set_config('test.disc', public.start_approval_fetch('89000000-0000-4000-8000-0000000000c1')::text, true);
select set_config('request.jwt.claims', '{}', true);
select throws_ok($$select public.store_approval_letter(current_setting('test.disc')::uuid, '18c0ffee10', 'x', null, now(), 'letters@n.test', '<p></p>', 1)$$,
  '22023', 'fetch-not-running', 'a signed-out app cannot store');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000089a1"}', true);
select lives_ok($$select public.disconnect_gmail()$$, 'the reader disconnects Gmail');
select throws_ok($$select public.store_approval_letter(current_setting('test.disc')::uuid, '18c0ffee11', 'x', null, now(), 'letters@n.test', '<p></p>', 1)$$,
  '22023', 'fetch-not-running', 'after disconnecting, the fetch cannot store');

select * from finish();
rollback;
