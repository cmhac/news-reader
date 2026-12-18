begin;
select plan(71);
-- Spec 096: invite-only sign-up. Invitations, the sign-up setting, the before-user-created auth
-- hook, the accept trigger, the admin functions and the Gmail own-address rule.
delete from public.items;
delete from public.sources;
delete from public.invitations;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('96000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'owner@example.test'),
  ('96000000-0000-4000-8000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@example.test'),
  ('96000000-0000-4000-8000-0000000000a3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'Reader@Example.test');
insert into public.admins (user_id, is_owner) values
  ('96000000-0000-4000-8000-0000000000a1', true),
  ('96000000-0000-4000-8000-0000000000a2', false);

-- The hint of the error a statement raises, or null when it raises none.
create function pg_temp.err_hint(statement text) returns text language plpgsql as $f$
declare h text;
begin
  execute statement;
  return null;
exception when others then
  get stacked diagnostics h = pg_exception_hint;
  return h;
end;
$f$;

-- shape ------------------------------------------------------------------------------------
select has_table('public', 'invitations', 'invitations exists');
select has_table('public', 'signup_settings', 'signup_settings exists');
select col_type_is('public', 'invitations', 'email', 'text', 'invitations.email');
select col_type_is('public', 'invitations', 'expires_at', 'timestamp with time zone', 'invitations.expires_at');
select col_not_null('public', 'invitations', 'send_failed', 'invitations.send_failed is required');
select col_type_is('public', 'signup_settings', 'invite_only', 'boolean', 'signup_settings.invite_only');
select ok((select relrowsecurity from pg_class where oid = 'public.invitations'::regclass), 'invitations has row level security');
select ok((select relrowsecurity from pg_class where oid = 'public.signup_settings'::regclass), 'signup_settings has row level security');
select ok(not has_table_privilege('authenticated', 'public.invitations', 'select'), 'readers cannot read invitations');
select ok(not has_table_privilege('anon', 'public.invitations', 'select'), 'anonymous callers cannot read invitations');
select ok(not has_table_privilege('authenticated', 'public.signup_settings', 'select'), 'readers cannot read the setting');
select is((select invite_only from public.signup_settings), true, 'invite-only is on when shipped');
select is((select count(*)::int from public.signup_settings), 1, 'the setting has one row');
select throws_ok($$insert into public.signup_settings (id, invite_only) values (false, true)$$, '23514', null, 'no second row');
select throws_ok($$insert into public.invitations (email) values ('Upper@Example.test')$$, '23514', null, 'addresses are stored lower case');
select throws_ok($$insert into public.invitations (email) values ('not-an-email')$$, '23514', null, 'the address must look like one');
select throws_ok($$insert into public.invitations (email) values (repeat('a', 320) || '@x.test')$$, '23514', null, 'at most 320 characters');
select throws_ok($$insert into public.invitations (email, accepted_at) values ('half@example.test', now())$$, '23514', null, 'accepted_at and account_id go together');

-- the auth hook ----------------------------------------------------------------------------
select ok(has_function_privilege('supabase_auth_admin', 'public.hook_before_user_created(jsonb)', 'execute'), 'Auth may run the hook');
select ok(not has_function_privilege('authenticated', 'public.hook_before_user_created(jsonb)', 'execute'), 'readers may not run the hook');
select ok(not has_function_privilege('anon', 'public.hook_before_user_created(jsonb)', 'execute'), 'anonymous callers may not run the hook');
select is(public.hook_before_user_created('{"user": {"email": "stranger@example.test"}}'),
  '{"error": {"message": "invite_only:stranger@example.test", "http_code": 403}}'::jsonb, 'an uninvited address is refused');
select is(public.hook_before_user_created('{"user": {"phone": "+15555550100"}}'),
  '{"error": {"message": "invite_only:", "http_code": 403}}'::jsonb, 'an account with no address is refused');
insert into public.invitations (id, email, expires_at) values
  ('96100000-0000-4000-8000-000000000001', 'friend@example.test', now() + interval '30 days'),
  ('96100000-0000-4000-8000-000000000002', 'late@example.test', now() - interval '1 minute');
select is(public.hook_before_user_created('{"user": {"email": " Friend@Example.TEST "}}'), '{}'::jsonb, 'a waiting invitation lets its address in, case and spaces ignored');
select is(public.hook_before_user_created('{"user": {"email": "late@example.test"}}')->'error'->>'message', 'invite_only:late@example.test', 'an expired invitation lets nobody in');
update public.signup_settings set invite_only = false;
select is(public.hook_before_user_created('{"user": {"email": "stranger@example.test"}}'), '{}'::jsonb, 'with invite-only off anyone gets in');
update public.signup_settings set invite_only = true;

-- accepting --------------------------------------------------------------------------------
insert into auth.users (id, instance_id, aud, role, email) values
  ('96000000-0000-4000-8000-0000000000b1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'FRIEND@example.test');
select ok((select accepted_at is not null and account_id = '96000000-0000-4000-8000-0000000000b1' from public.invitations where id = '96100000-0000-4000-8000-000000000001'), 'creating the account marks its invitation accepted');
select is(public.hook_before_user_created('{"user": {"email": "friend@example.test"}}')->'error'->>'message', 'invite_only:friend@example.test', 'an accepted invitation lets nobody else in');

-- access to the admin functions -----------------------------------------------------------
set local role anon;
select throws_ok($$select * from public.admin_invitations()$$, '42501', null, 'anonymous callers cannot list invitations');
select throws_ok($$select * from public.admin_signup_settings()$$, '42501', null, 'anonymous callers cannot read the setting');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"96000000-0000-4000-8000-0000000000a3"}', true);
select throws_ok($$select * from public.admin_invitations()$$, '42501', null, 'a reader cannot list invitations');
select throws_ok($$select * from public.admin_invite('x@example.test')$$, '42501', null, 'a reader cannot invite');
select throws_ok($$select * from public.admin_resend_invitation('96100000-0000-4000-8000-000000000002')$$, '42501', null, 'a reader cannot resend');
select throws_ok($$select public.admin_invitation_sent('96100000-0000-4000-8000-000000000002', true)$$, '42501', null, 'a reader cannot record a send');
select throws_ok($$select public.admin_cancel_invitation('96100000-0000-4000-8000-000000000002')$$, '42501', null, 'a reader cannot cancel');
select throws_ok($$select * from public.admin_signup_settings()$$, '42501', null, 'a reader cannot read the setting');
select throws_ok($$select public.admin_set_invite_only(false)$$, '42501', null, 'a reader cannot change the setting');
reset role;

-- inviting ---------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"96000000-0000-4000-8000-0000000000a2"}', true);
select throws_ok($$select * from public.admin_invite('nope')$$, '22023', null, 'a bad address is refused');
select is(pg_temp.err_hint($q$select * from public.admin_invite('nope')$q$), 'bad_email', 'with hint bad_email');
select is(pg_temp.err_hint($q$select * from public.admin_invite(' reader@example.TEST ')$q$), 'has_account', 'an address with an account is refused');
select is(pg_temp.err_hint($q$select * from public.admin_invite('friend@example.test')$q$), 'has_account', 'an accepted address has an account');
select lives_ok($$select * from public.admin_invite('  New@Example.test ')$$, 'an admin invites a new address');
reset role;
select ok((select email = 'new@example.test' and invited_by = '96000000-0000-4000-8000-0000000000a2'
  and expires_at between now() + interval '29 days 23 hours' and now() + interval '30 days 1 hour'
  and last_sent_at is null and not send_failed
  from public.invitations where email = 'new@example.test'), 'saved trimmed, lower case, by the admin, for 30 days');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"96000000-0000-4000-8000-0000000000a2"}', true);
select is(pg_temp.err_hint($q$select * from public.admin_invite('new@example.test')$q$), 'already_invited', 'a waiting address cannot be invited twice');
select is((select email from public.admin_invite('LATE@example.test')), 'late@example.test', 'inviting an expired address resends it');
reset role;
select ok((select expires_at > now() + interval '29 days' from public.invitations where id = '96100000-0000-4000-8000-000000000002'), 'and gives it another 30 days');
select is((select count(*)::int from public.invitations where email = 'late@example.test'), 1, 'without a second row');

-- recording the send ----------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"96000000-0000-4000-8000-0000000000a2"}', true);
select lives_ok($$select public.admin_invitation_sent('96100000-0000-4000-8000-000000000002', false)$$, 'a failed send is recorded');
reset role;
select ok((select send_failed and last_sent_at is null from public.invitations where id = '96100000-0000-4000-8000-000000000002'), 'as failed, never sent');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"96000000-0000-4000-8000-0000000000a2"}', true);
select lives_ok($$select public.admin_invitation_sent('96100000-0000-4000-8000-000000000002', true)$$, 'a good send is recorded');
reset role;
select ok((select not send_failed and last_sent_at > now() - interval '1 minute' from public.invitations where id = '96100000-0000-4000-8000-000000000002'), 'with the time it went out');

-- listing, resending, cancelling ----------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"96000000-0000-4000-8000-0000000000a2"}', true);
select is((select count(*)::int from public.admin_invitations()), 3, 'admins see every invitation');
select is((select state from public.admin_invitations() where email = 'friend@example.test'), 'accepted', 'accepted state');
select is((select state from public.admin_invitations() where email = 'new@example.test'), 'waiting', 'waiting state');
select is((select invited_by_email from public.admin_invitations() where email = 'new@example.test'), 'admin@example.test', 'with who invited');
reset role;
update public.invitations set expires_at = now() - interval '1 day' where email = 'new@example.test';
select id as new_id from public.invitations where email = 'new@example.test' \gset
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"96000000-0000-4000-8000-0000000000a2"}', true);
select is((select state from public.admin_invitations() where email = 'new@example.test'), 'expired', 'expired state');
select is((select email from public.admin_resend_invitation(:'new_id')), 'new@example.test', 'an expired invitation can be resent');
select is((select state from public.admin_invitations() where email = 'new@example.test'), 'waiting', 'and is waiting again');
select is(pg_temp.err_hint($q$select * from public.admin_resend_invitation('96100000-0000-4000-8000-000000000001')$q$), 'not_found', 'an accepted invitation cannot be resent');
select is(pg_temp.err_hint($q$select public.admin_cancel_invitation('96100000-0000-4000-8000-000000000001')$q$), 'not_found', 'nor cancelled');
select lives_ok($$select public.admin_cancel_invitation('96100000-0000-4000-8000-000000000002')$$, 'an admin cancels an invitation');
reset role;
select is((select count(*)::int from public.invitations where id = '96100000-0000-4000-8000-000000000002'), 0, 'cancelling deletes it');
select is(public.hook_before_user_created('{"user": {"email": "late@example.test"}}')->'error'->>'message', 'invite_only:late@example.test', 'a cancelled address is refused');

-- the setting -----------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"96000000-0000-4000-8000-0000000000a2"}', true);
select is((select invite_only from public.admin_signup_settings()), true, 'any admin reads the setting');
select is(pg_temp.err_hint($q$select public.admin_set_invite_only(false)$q$), 'owner', 'only the owner changes it');
select set_config('request.jwt.claims', '{"sub":"96000000-0000-4000-8000-0000000000a1"}', true);
select lives_ok($$select public.admin_set_invite_only(false)$$, 'the owner turns invite-only off');
reset role;
select ok((select not invite_only and changed_by = '96000000-0000-4000-8000-0000000000a1' from public.signup_settings), 'the change and who made it are kept');

-- deleting an account removes its accepted invitation -------------------------------------
delete from auth.users where id = '96000000-0000-4000-8000-0000000000b1';
select is((select count(*)::int from public.invitations where email = 'friend@example.test'), 0, 'the accepted invitation goes with the account');

-- Gmail must be the reader's own address --------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"96000000-0000-4000-8000-0000000000a3"}', true);
select is(pg_temp.err_hint($q$select public.connect_gmail('token-x', 'someone.else@gmail.test')$q$), 'gmail_not_own', 'another mailbox is refused');
reset role;
select is((select count(*)::int from public.google_tokens where owner_id = '96000000-0000-4000-8000-0000000000a3'), 0, 'and no token is kept');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"96000000-0000-4000-8000-0000000000a3"}', true);
select lives_ok($$select public.connect_gmail('token-y', ' reader@example.TEST ')$$, 'the own address connects, case and spaces ignored');
reset role;

select * from finish();
rollback;
