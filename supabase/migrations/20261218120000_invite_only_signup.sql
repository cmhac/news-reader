-- Spec 096: invite-only sign-up. While signup_settings.invite_only is on, Supabase Auth calls
-- hook_before_user_created before it writes any new auth.users row, and the hook refuses an address
-- without a waiting invitation. Administrators manage invitations through the admin functions
-- below (the invitations Edge Function sends the email). connect_gmail accepts only the account's
-- own address, for every reader.

-- Tables ------------------------------------------------------------------------------------

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null
    check (email = lower(btrim(email)) and char_length(email) <= 320 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  invited_by uuid references auth.users (id) on delete set null,
  invited_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  last_sent_at timestamptz,
  send_failed boolean not null default false,
  accepted_at timestamptz,
  account_id uuid references auth.users (id) on delete cascade,
  check ((accepted_at is null) = (account_id is null))
);
comment on table public.invitations is
  'Spec 096: an administrator''s invitation for one address. Waiting until accepted; expired 30 days after its email was last sent. Only the admin functions and the auth.users trigger write it.';
create unique index invitations_one_open_idx on public.invitations (email) where accepted_at is null;
create index invitations_invited_by_idx on public.invitations (invited_by);
create index invitations_account_id_idx on public.invitations (account_id);
alter table public.invitations enable row level security;
revoke all on table public.invitations from anon, authenticated;

create table public.signup_settings (
  id boolean primary key default true check (id),
  invite_only boolean not null,
  changed_by uuid references auth.users (id) on delete set null,
  changed_at timestamptz not null default now()
);
comment on table public.signup_settings is
  'Spec 096: the one sign-up setting. While invite_only is true a new account needs a waiting invitation. Only the owner changes it.';
create index signup_settings_changed_by_idx on public.signup_settings (changed_by);
alter table public.signup_settings enable row level security;
revoke all on table public.signup_settings from anon, authenticated;
insert into public.signup_settings (invite_only) values (true);

-- The auth hook -----------------------------------------------------------------------------
-- Called by Supabase Auth (role supabase_auth_admin) before it creates any account, by every
-- route: email code or link, Google, the sign-up endpoint. The secret-key admin API is not a
-- sign-up route and is not stopped. Returns {} to allow, or a 403 the app recognises by its
-- "invite_only:" prefix.

create function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  address text := lower(btrim(coalesce(event->'user'->>'email', '')));
begin
  if not (select s.invite_only from public.signup_settings s where s.id) then
    return '{}'::jsonb;
  end if;
  if address <> '' and exists (
    select 1 from public.invitations i
    where i.email = address and i.accepted_at is null and i.expires_at > now()
  ) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object(
    'error', jsonb_build_object('http_code', 403, 'message', 'invite_only:' || address)
  );
end;
$$;
revoke all on function public.hook_before_user_created(jsonb) from public, anon, authenticated;
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;

-- Accepting ---------------------------------------------------------------------------------
-- The account was just created for an address the hook let in: its open invitation is accepted.

create function public.accept_invitation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is not null then
    update public.invitations
    set accepted_at = now(), account_id = new.id
    where email = lower(btrim(new.email)) and accepted_at is null;
  end if;
  return new;
end;
$$;
revoke all on function public.accept_invitation() from public, anon, authenticated;
create trigger accept_invitation after insert on auth.users
  for each row execute function public.accept_invitation();

-- Admin functions ---------------------------------------------------------------------------

create function public.admin_signup_settings()
returns table (invite_only boolean, changed_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query select s.invite_only, s.changed_at from public.signup_settings s where s.id;
end;
$$;

create function public.admin_set_invite_only(p_on boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_owner();
  update public.signup_settings
  set invite_only = coalesce(p_on, true), changed_by = (select auth.uid()), changed_at = now()
  where id;
end;
$$;

create function public.admin_invitations()
returns table (
  id uuid, email text, invited_by_email text, invited_at timestamptz, expires_at timestamptz,
  last_sent_at timestamptz, send_failed boolean, accepted_at timestamptz, state text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  select i.id, i.email, u.email::text, i.invited_at, i.expires_at, i.last_sent_at, i.send_failed,
    i.accepted_at,
    case when i.accepted_at is not null then 'accepted'
         when i.expires_at <= now() then 'expired'
         else 'waiting' end
  from public.invitations i
  left join auth.users u on u.id = i.invited_by
  order by i.accepted_at is not null, i.invited_at desc, i.email;
end;
$$;

create function public.admin_invite(p_email text)
returns table (id uuid, email text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  address text := lower(btrim(coalesce(p_email, '')));
  open_row public.invitations;
begin
  perform public.require_admin();
  if char_length(address) > 320 or address !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'that is not an email address' using errcode = '22023', hint = 'bad_email';
  end if;
  if exists (select 1 from auth.users u where lower(btrim(u.email)) = address) then
    raise exception 'that address already has an account' using errcode = '22023', hint = 'has_account';
  end if;
  select * into open_row from public.invitations i where i.email = address and i.accepted_at is null;
  if found and open_row.expires_at > now() then
    raise exception 'that address is already invited' using errcode = '22023', hint = 'already_invited';
  end if;
  if found then
    return query
    update public.invitations i
    set expires_at = now() + interval '30 days', invited_by = (select auth.uid())
    where i.id = open_row.id
    returning i.id, i.email, i.expires_at;
    return;
  end if;
  return query
  insert into public.invitations as i (email, invited_by)
  values (address, (select auth.uid()))
  returning i.id, i.email, i.expires_at;
end;
$$;

create function public.admin_resend_invitation(p_id uuid)
returns table (id uuid, email text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  update public.invitations i
  set expires_at = now() + interval '30 days'
  where i.id = p_id and i.accepted_at is null
  returning i.id, i.email, i.expires_at;
  if not found then
    raise exception 'no open invitation with that id' using errcode = '22023', hint = 'not_found';
  end if;
end;
$$;

create function public.admin_invitation_sent(p_id uuid, p_ok boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  update public.invitations i
  set send_failed = not coalesce(p_ok, false),
      last_sent_at = case when coalesce(p_ok, false) then now() else i.last_sent_at end
  where i.id = p_id and i.accepted_at is null;
  if not found then
    raise exception 'no open invitation with that id' using errcode = '22023', hint = 'not_found';
  end if;
end;
$$;

create function public.admin_cancel_invitation(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  delete from public.invitations i where i.id = p_id and i.accepted_at is null;
  if not found then
    raise exception 'no open invitation with that id' using errcode = '22023', hint = 'not_found';
  end if;
end;
$$;

revoke all on function public.admin_signup_settings() from public, anon;
revoke all on function public.admin_set_invite_only(boolean) from public, anon;
revoke all on function public.admin_invitations() from public, anon;
revoke all on function public.admin_invite(text) from public, anon;
revoke all on function public.admin_resend_invitation(uuid) from public, anon;
revoke all on function public.admin_invitation_sent(uuid, boolean) from public, anon;
revoke all on function public.admin_cancel_invitation(uuid) from public, anon;
grant execute on function public.admin_signup_settings() to authenticated;
grant execute on function public.admin_set_invite_only(boolean) to authenticated;
grant execute on function public.admin_invitations() to authenticated;
grant execute on function public.admin_invite(text) to authenticated;
grant execute on function public.admin_resend_invitation(uuid) to authenticated;
grant execute on function public.admin_invitation_sent(uuid, boolean) to authenticated;
grant execute on function public.admin_cancel_invitation(uuid) to authenticated;

-- Gmail is the reader's own address ---------------------------------------------------------
-- Same as spec 040's connect_gmail, plus the own-address check before anything is written. The
-- address is stored trimmed and lower case.

create or replace function public.connect_gmail(token text, gmail_email text, token_scopes text[] default '{}')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  address text := lower(btrim(coalesce(gmail_email, '')));
  can_modify boolean := token_scopes && array[
    'https://www.googleapis.com/auth/gmail.modify', 'gmail.modify', 'https://mail.google.com/'
  ]::text[];
  was_enabled timestamptz;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if address is distinct from (select lower(btrim(u.email)) from auth.users u where u.id = uid) then
    raise exception 'Gmail must be the account''s own address' using errcode = '42501', hint = 'gmail_not_own';
  end if;
  perform public.save_google_refresh_token(token, token_scopes);
  select g.sync_enabled_at into was_enabled from public.gmail_accounts g where g.owner_id = uid;
  insert into public.gmail_accounts (owner_id, email) values (uid, address)
  on conflict (owner_id) do update
    set email = excluded.email,
        needs_reconnect_since = null,
        history_id = case when public.gmail_accounts.email is distinct from excluded.email then null else public.gmail_accounts.history_id end,
        watch_expires_at = case when public.gmail_accounts.email is distinct from excluded.email then null else public.gmail_accounts.watch_expires_at end,
        last_sync_at = case when public.gmail_accounts.email is distinct from excluded.email then null else public.gmail_accounts.last_sync_at end,
        label_id = case when public.gmail_accounts.email is distinct from excluded.email then null else public.gmail_accounts.label_id end;
  if not can_modify then
    update public.gmail_accounts set sync_enabled_at = null where owner_id = uid;
    return;
  end if;
  if was_enabled is not null then
    return;
  end if;
  update public.gmail_accounts set sync_enabled_at = now() where owner_id = uid;
  insert into public.gmail_sync_changes (owner_id, item_id, message_id, add_label, want_read)
  select uid, i.id, i.external_id, true,
         exists (select 1 from public.reader_item_state s where s.owner_id = uid and s.item_id = i.id)
  from public.items i
  where i.owner_id = uid and i.platform = 'newsletter'
  on conflict (owner_id, item_id) do update
    set add_label = true,
        want_read = coalesce(public.gmail_sync_changes.want_read, excluded.want_read);
end;
$$;
