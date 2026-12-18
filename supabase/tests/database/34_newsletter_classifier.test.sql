begin;
select plan(45);
-- Spec 095: how a sender was found, model suggestions from the worker and the first pass, Add from
-- a Gmail search and its Undo, and the private model bucket.
delete from public.items;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000095a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'reader@example.test'),
  ('00000000-0000-4000-8000-0000000095a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'other@example.test'),
  ('00000000-0000-4000-8000-0000000095a3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'nogmail@example.test');
insert into public.gmail_accounts (owner_id, email) values
  ('00000000-0000-4000-8000-0000000095a1', 'reader@example.test'),
  ('00000000-0000-4000-8000-0000000095a2', 'other@example.test');
insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status) values
  ('95000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000095a1', 'wait@n.test', 'Waiting', 'keyword', 'pending'),
  ('95000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000095a1', 'no@n.test', 'Rejected', 'keyword', 'rejected'),
  ('95000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000095a1', 'yes@n.test', 'Approved', 'substack', 'approved'),
  ('95000000-0000-4000-8000-0000000000c4', '00000000-0000-4000-8000-0000000095a2', 'theirs@n.test', 'Theirs', 'other', 'approved');

-- schema
select has_column('public', 'newsletter_senders', 'found_by', 'found_by exists');
select col_default_is('public', 'newsletter_senders', 'found_by', 'rules'::text, 'existing and new senders default to rules');
select has_column('public', 'newsletter_senders', 'model_version', 'model_version exists');
select has_column('public', 'newsletter_senders', 'model_score', 'model_score exists');
select results_eq($$select distinct found_by::text from public.newsletter_senders$$, $$values ('rules')$$, 'rows before this feature read as rules');
select has_function('public', 'note_newsletter_sender', array['uuid', 'text', 'text', 'text', 'text', 'text', 'real'], 'note_newsletter_sender takes how it was found');
select hasnt_function('public', 'note_newsletter_sender', array['uuid', 'text', 'text', 'text'], 'the old four-argument form is gone (no overload)');
select has_function('public', 'add_newsletter_sender', array['text', 'text'], 'add_newsletter_sender exists');
select has_function('public', 'undo_add_newsletter_sender', array['uuid'], 'undo_add_newsletter_sender exists');
select ok(not has_function_privilege('anon', 'public.add_newsletter_sender(text, text)', 'execute'), 'anon cannot add');
select ok(not has_function_privilege('anon', 'public.undo_add_newsletter_sender(uuid)', 'execute'), 'anon cannot undo an add');
select ok(not has_function_privilege('authenticated', 'public.note_newsletter_sender(uuid, text, text, text, text, text, real)', 'execute'), 'readers cannot call the worker function');
select ok(not has_column_privilege('authenticated', 'public.newsletter_senders', 'found_by', 'update'), 'readers cannot change how a sender was found');

-- the check: model fields go together, only with found_by = model
select throws_ok($$insert into public.newsletter_senders (owner_id, address, detected_as, found_by) values ('00000000-0000-4000-8000-0000000095a1', 'a@n.test', 'other', 'model')$$, '23514', null, 'a model sender needs a version and score');
select throws_ok($$insert into public.newsletter_senders (owner_id, address, detected_as, model_score) values ('00000000-0000-4000-8000-0000000095a1', 'b@n.test', 'other', 0.5)$$, '23514', null, 'a rules sender has no score');
select throws_ok($$insert into public.newsletter_senders (owner_id, address, detected_as, found_by, model_version, model_score) values ('00000000-0000-4000-8000-0000000095a1', 'c@n.test', 'other', 'model', 'v', 1.5)$$, '23514', null, 'a score is at most 1');
select throws_ok($$insert into public.newsletter_senders (owner_id, address, detected_as, found_by) values ('00000000-0000-4000-8000-0000000095a1', 'd@n.test', 'other', 'magic')$$, '23514', null, 'found_by is one of three values');

-- the worker records a model suggestion, and never changes an existing sender
select is(public.note_newsletter_sender('00000000-0000-4000-8000-0000000095a1', 'm@n.test', 'Model pick', 'keyword', 'model', '2026-12-17.1', 0.42) -> 'sender' ->> 'found_by', 'model', 'the worker stores a model suggestion');
select results_eq($$select model_version, round(model_score::numeric, 2), status::text from public.newsletter_senders where address = 'm@n.test'$$,
  $$values ('2026-12-17.1'::text, 0.42::numeric, 'pending'::text)$$, 'with its version and score, waiting for review');
select is(public.note_newsletter_sender('00000000-0000-4000-8000-0000000095a1', 'wait@n.test', 'Waiting', 'keyword', 'model', 'v', 0.9) -> 'sender' ->> 'found_by', 'rules', 'an existing sender is never changed');
select is(public.note_newsletter_sender('00000000-0000-4000-8000-0000000095a1', 'r@n.test', 'Rules', 'substack') -> 'sender' ->> 'found_by', 'rules', 'the old four-argument call still works');

-- the app's first pass
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000095a1"}', true);
select is(public.note_first_pass_sender('fp@n.test', 'First pass', 'keyword', '[]'::jsonb, 'model', '2026-12-17.1', 0.3) -> 'sender' ->> 'found_by', 'model', 'the first pass stores a model suggestion');
select is(public.note_first_pass_sender('fp2@n.test', 'Rules pick', 'substack') -> 'sender' ->> 'found_by', 'rules', 'the first pass defaults to rules');
select throws_ok($$select public.note_first_pass_sender('x@n.test', 'X', 'other', '[]'::jsonb, 'reader')$$, '22023', 'unknown finding', 'the first pass cannot claim a reader add');
select throws_ok($$select public.note_first_pass_sender('x@n.test', 'X', 'other', '[]'::jsonb, 'model')$$, '22023', 'unknown finding', 'a model pick needs its version and score');
select throws_ok($$select public.note_first_pass_sender('x@n.test', 'X', 'other', '[]'::jsonb, 'rules', 'v', 0.2)$$, '22023', 'unknown finding', 'a rules pick has no score');
select throws_ok($$select public.note_first_pass_sender('x@n.test', 'X', 'other', '[]'::jsonb, null)$$, '22023', 'unknown finding', 'found_by is required');

-- Add from a Gmail search
select results_eq($$select status::text, found_by::text, detected_as::text, decided_at is not null from public.add_newsletter_sender(' New@N.test ', 'New Letter')$$,
  $$values ('approved'::text, 'reader'::text, 'other'::text, true)$$, 'a new sender is added approved, found by the reader');
select results_eq($$select id, status::text, found_by::text from public.add_newsletter_sender('wait@n.test', 'waiting')$$,
  $$values ('95000000-0000-4000-8000-0000000000c1'::uuid, 'approved'::text, 'rules'::text)$$, 'a waiting sender is approved and keeps how it was found');
select results_eq($$select status::text from public.add_newsletter_sender('no@n.test', 'Rejected')$$, $$values ('approved'::text)$$, 'a rejected sender is approved again');
select results_eq($$select id, status::text from public.add_newsletter_sender('yes@n.test', 'Approved')$$,
  $$values ('95000000-0000-4000-8000-0000000000c3'::uuid, 'approved'::text)$$, 'an approved sender is unchanged');
select is((select count(*)::int from public.newsletter_senders where address = 'new@n.test'), 1, 'adding twice keeps one sender');
select is((select found_by::text from public.add_newsletter_sender('new@n.test', 'New Letter')), 'reader', 'adding again returns the same sender');
select throws_ok($$select public.add_newsletter_sender('not an address', 'X')$$, '22023', 'not an email address', 'the address is checked');
select throws_ok($$select public.add_newsletter_sender('ok@n.test', repeat('a', 201))$$, '22023', 'the sender name is too long', 'the name is checked');

-- Undo of an add
select set_config('test.added', (select id::text from public.newsletter_senders where address = 'new@n.test'), true);
reset role;
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id)
  values ('95000000-0000-4000-8000-0000000000e1', 'newsletter', 'm95', 'https://letter.test/95', 'Fetched', '00000000-0000-4000-8000-0000000095a1', current_setting('test.added')::uuid);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000095a1"}', true);
select is(public.undo_add_newsletter_sender('95000000-0000-4000-8000-0000000000c1'), false, 'undo leaves a sender the reader already had');
select is(public.undo_add_newsletter_sender(current_setting('test.added')::uuid), true, 'undo removes a sender the reader just added');
reset role;
select is((select count(*)::int from public.newsletter_senders where address = 'new@n.test'), 0, 'the sender is gone');
select is((select count(*)::int from public.items where id = '95000000-0000-4000-8000-0000000000e1'), 0, 'and so is its fetched mail');
insert into public.newsletter_senders (id, owner_id, address, detected_as, status, found_by, decided_at) values
  ('95000000-0000-4000-8000-0000000000c5', '00000000-0000-4000-8000-0000000095a1', 'old@n.test', 'other', 'approved', 'reader', now() - interval '11 minutes');
update public.newsletter_senders set decided_at = now() - interval '11 minutes' where id = '95000000-0000-4000-8000-0000000000c5';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000095a1"}', true);
select is(public.undo_add_newsletter_sender('95000000-0000-4000-8000-0000000000c5'), false, 'undo ends after 10 minutes');
select is(public.undo_add_newsletter_sender('95000000-0000-4000-8000-0000000000c4'), false, 'undo never touches another reader''s sender');

-- no Gmail connected
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000095a3"}', true);
select throws_ok($$select public.add_newsletter_sender('z@n.test', 'Z')$$, '42501', 'connect Gmail first', 'adding needs a connected Gmail');
reset role;

-- the private model bucket
select results_eq($$select public from storage.buckets where id = 'classifier-models'$$, $$values (false)$$, 'the model bucket exists and is private');
select is((select count(*)::int from pg_policies where schemaname = 'storage' and tablename = 'objects' and (qual like '%classifier-models%' or with_check like '%classifier-models%')), 0, 'no reader or anonymous policy opens it');
set local role anon;
select is((select count(*)::int from storage.objects where bucket_id = 'classifier-models'), 0, 'anon sees nothing in it');
reset role;

select * from finish();
rollback;
