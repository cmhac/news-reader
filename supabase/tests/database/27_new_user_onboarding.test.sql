begin;
select plan(44);
-- Spec 062: chosen outlets, onboarding state and the in-app first Gmail pass.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'new@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'other@example.test');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled, active) values
  ('10000000-0000-4000-8000-000000000001', 'one', 'Outlet One', 'https://one.test', 'one.test', false, true),
  ('10000000-0000-4000-8000-000000000002', 'two', 'Outlet Two', 'https://two.test', 'two.test', false, true);
insert into public.items (id, platform, external_id, url, title, source_id, published_at) values
  ('30000000-0000-4000-8000-000000000001', 'news', 'n1', 'https://one.test/1', 'One', '10000000-0000-4000-8000-000000000001', now() - interval '2 hours'),
  ('30000000-0000-4000-8000-000000000002', 'news', 'n2', 'https://two.test/1', 'Two', '10000000-0000-4000-8000-000000000002', now() - interval '1 hour');
insert into public.gmail_accounts (owner_id, email) values ('00000000-0000-4000-8000-0000000000a1', 'new@example.test');
insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status) values
  ('62000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1', 'kept@n.test', 'Kept', 'other', 'approved'),
  ('62000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000a1', 'gone@n.test', 'Gone', 'other', 'rejected');

-- schema
select hasnt_table('public', 'reader_hidden_sources', 'the hide list is gone');
select has_column('public', 'reader_settings', 'onboarding_state', 'reader_settings has onboarding_state');
select has_column('public', 'gmail_accounts', 'first_pass_started_at', 'gmail_accounts has first_pass_started_at');
select has_function('public', 'note_first_pass_sender', array['text', 'text', 'text', 'jsonb', 'text', 'text', 'real'], 'note_first_pass_sender exists (spec 095 added how it was found)');

-- a new reader sees no news until they choose
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select is((select count(*)::int from public.feed_items where not hidden and source_kind = 'outlet'), 0, 'a new reader has no news in their feed');
select is((select count(*)::int from public.feed_unread_counts() where source_kind = 'outlet' and hidden), 2, 'counts mark both outlets as not chosen');
select lives_ok($$insert into public.reader_sources (owner_id, source_id) values ('00000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-000000000002')$$, 'the reader chooses outlet two');
select results_eq($$select id from public.feed_items where not hidden and source_kind = 'outlet'$$,
  $$values ('30000000-0000-4000-8000-000000000002'::uuid)$$, 'only the chosen outlet''s news is in the feed');
select is((select count(*)::int from public.feed_items where source_id = '10000000-0000-4000-8000-000000000001'), 1, 'a feed filtered to an outlet not chosen still shows it');
select lives_ok($$delete from public.reader_sources where source_id = '10000000-0000-4000-8000-000000000002'$$, 'the reader unchooses it');
select is((select count(*)::int from public.feed_items where not hidden and source_kind = 'outlet'), 0, 'its news leaves the feed');

-- onboarding state
select lives_ok($$select public.set_onboarding('in_progress', 2::smallint)$$, 'saving step 2');
select results_eq($$select onboarding_state, onboarding_step::int, theme::text from public.reader_settings$$,
  $$values ('in_progress'::text, 2, 'system'::text)$$, 'the state and step are saved, the theme keeps its default');
select lives_ok($$select public.set_onboarding('finished')$$, 'finishing');
select results_eq($$select onboarding_state, onboarding_step from public.reader_settings$$,
  $$values ('finished'::text, null::smallint)$$, 'finished has no step');
select throws_ok($$select public.set_onboarding('done')$$, '22023', null, 'an unknown state is refused');
select throws_ok($$select public.set_onboarding('in_progress')$$, '22023', null, 'in_progress needs a step');
select throws_ok($$select public.set_onboarding('in_progress', 6::smallint)$$, '22023', null, 'step 6 is refused (spec 102 added step 5)');
select throws_ok($$select public.set_onboarding('skipped', 1::smallint)$$, '22023', null, 'a step goes with in_progress only');
select throws_ok($$update public.reader_settings set owner_id = '00000000-0000-4000-8000-0000000000a2'$$, '42501', null, 'the owner cannot be changed');

-- first pass: once per connection
select is(public.start_gmail_first_pass(), true, 'the first pass may start');
select is(public.start_gmail_first_pass(), false, 'a second start (another device) is refused');
select is(public.finish_gmail_first_pass(-3, 2, now() - interval '9 days'), true, 'the pass records how far it got');
select results_eq($$select first_pass_checked, first_pass_senders, first_pass_finished_at is not null from public.gmail_accounts$$,
  $$values (0, 2, true)$$, 'counts are clamped at zero and the finish is stored');
select is(public.finish_gmail_first_pass(10, 10, now()), false, 'the finish is stored once');

-- saving senders found by the pass
select isnt(public.note_first_pass_sender('Casey@Platformer.News', 'Platformer', 'other',
  '[{"message_id":"m1","subject":"One","snippet":"First","received_at":"2026-12-13T10:00:00Z"},
    {"message_id":"m2","subject":"Two","snippet":"Second","received_at":"2026-12-14T10:00:00Z"}]'::jsonb), null, 'a found sender is saved');
select results_eq($$select address, status::text from public.newsletter_senders where display_name = 'Platformer'$$,
  $$values ('casey@platformer.news'::text, 'pending'::text)$$, 'it waits for review, address in lower case');
select is((select count(*)::int from public.newsletter_previews), 2, 'its previews are saved');
select is((public.note_first_pass_sender('casey@platformer.news', 'Platformer', 'other',
  '[{"message_id":"m3","subject":"Three","snippet":"x","received_at":"2026-12-14T11:00:00Z"}]'::jsonb) ->> 'created')::boolean,
  false, 'the same sender again is not a second sender');
select is((select count(*)::int from public.newsletter_senders where address = 'casey@platformer.news'), 1, 'still one sender');
select is((select count(*)::int from public.newsletter_previews), 3, 'later emails add previews');
select is((public.note_first_pass_sender('gone@n.test', 'Gone', 'other',
  '[{"message_id":"g1","subject":"G","snippet":"x","received_at":"2026-12-14T11:00:00Z"}]'::jsonb) -> 'sender' ->> 'status'),
  'rejected', 'a rejected sender stays rejected');
select is((select count(*)::int from public.newsletter_previews where sender_id = '62000000-0000-4000-8000-0000000000c2'), 0, 'and gets no previews');
select is((select count(*)::int from public.newsletter_previews where sender_id = '62000000-0000-4000-8000-0000000000c1'), 0, 'an approved sender gets no previews either');
select throws_ok($$select public.note_first_pass_sender('not an address', 'X', 'other', '[]'::jsonb)$$, '22023', null, 'a bad address is refused');
select throws_ok($$select public.note_first_pass_sender('a@b.test', 'X', 'magic', '[]'::jsonb)$$, '22023', null, 'an unknown detection is refused');
select throws_ok($$select public.note_first_pass_sender('a@b.test', repeat('n', 201), 'other', '[]'::jsonb)$$, '22023', null, 'a long name is refused');
select throws_ok($$select public.note_first_pass_sender('a@b.test', 'X', 'other',
  (select jsonb_agg(jsonb_build_object('message_id', 'p' || i, 'received_at', '2026-12-14T10:00:00Z')) from generate_series(1, 6) i))$$,
  '22023', null, 'six previews are refused');
select throws_ok($$select public.note_first_pass_sender('a@b.test', 'X', 'other', '[{"message_id":"x"}]'::jsonb)$$, '22023', null, 'a preview needs a received time');
select throws_ok($$insert into public.newsletter_previews (owner_id, sender_id, message_id, received_at)
  values ('00000000-0000-4000-8000-0000000000a1', '62000000-0000-4000-8000-0000000000c1', 'x', now())$$, '42501', null, 'the table itself stays closed to readers');

-- another reader: no Gmail, no saving, and nothing of the first reader's
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a2"}', true);
select throws_ok($$select public.note_first_pass_sender('a@b.test', 'X', 'other', '[]'::jsonb)$$, '42501', null, 'without a Gmail connection nothing is saved');
select is(public.start_gmail_first_pass(), false, 'without a Gmail connection no pass starts');
select is((select count(*)::int from public.reader_settings), 0, 'the other reader sees no one else''s onboarding state');
reset role;

-- the worker finds the row the pass made
select is((public.note_newsletter_sender('00000000-0000-4000-8000-0000000000a1', 'casey@platformer.news', 'Platformer', 'other') ->> 'created')::boolean,
  false, 'the background job finds the same sender, not a new one');
select * from finish();
rollback;
