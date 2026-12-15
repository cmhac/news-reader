-- Spec 078: the admin section. Every admin read and action is a security definer function that
-- starts with require_admin() (role changes: require_owner()). The service-only tables stay
-- closed to the API roles.

-- The owner ---------------------------------------------------------------------------------
-- Exactly one administrator may be the owner: the first one. Only the owner grants and revokes
-- the role; nobody, the owner included, can change the owner through the API.

alter table public.admins add column is_owner boolean not null default false;
create unique index admins_one_owner_idx on public.admins (is_owner) where is_owner;

update public.admins set is_owner = true
where user_id = (select a.user_id from public.admins a order by a.created_at, a.user_id limit 1);

-- Keeps the owner's row and flag as they are for every role but the table's owner (migrations).
create function public.guard_admin_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('postgres', 'supabase_admin') then
    return coalesce(new, old);
  end if;
  if tg_op = 'DELETE' and old.is_owner then
    raise exception 'the owner cannot be removed' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and (new.is_owner is distinct from old.is_owner or new.user_id <> old.user_id) then
    raise exception 'the owner cannot be changed' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' and new.is_owner then
    raise exception 'the owner cannot be changed' using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger admins_guard_owner before insert or update or delete on public.admins
  for each row execute function public.guard_admin_owner();

create function public.require_owner()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.admins a where a.user_id = (select auth.uid()) and a.is_owner) then
    raise exception 'only the owner can change who is an administrator' using errcode = '42501', hint = 'owner';
  end if;
end;
$$;

-- What the caller may do: hides owner-only controls in the app. Never raises.
create function public.admin_me()
returns table (is_admin boolean, is_owner boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid())),
    coalesce((select a.is_owner from public.admins a where a.user_id = (select auth.uid())), false);
$$;

-- Suspensions -------------------------------------------------------------------------------

create table public.suspensions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  suspended_at timestamptz not null default now(),
  suspended_by uuid references auth.users (id) on delete set null
);
create index suspensions_by_idx on public.suspensions (suspended_by) where suspended_by is not null;
alter table public.suspensions enable row level security;
revoke all on table public.suspensions from anon, authenticated;

-- True when the caller is suspended. Used on every Data API request and by the storage policy.
create function public.is_suspended()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.suspensions s where s.user_id = (select auth.uid()));
$$;

-- PostgREST runs this before every Data API request (pgrst.db_pre_request): a suspended reader's
-- request is refused even while their access token has not expired yet.
create function public.check_request()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and public.is_suspended() then
    raise exception 'this account is suspended' using errcode = '42501', hint = 'suspended';
  end if;
end;
$$;

alter role authenticator set pgrst.db_pre_request = 'public.check_request';
notify pgrst, 'reload config';

-- A suspended reader cannot read their stored newsletter images either (Storage skips the hook).
drop policy newsletter_images_read on storage.objects;
create policy newsletter_images_read on storage.objects for select to authenticated
  using (bucket_id = 'newsletter-images' and (storage.foldername(name))[1] = (select auth.uid())::text
    and not public.is_suspended());

-- Outlets -----------------------------------------------------------------------------------

-- Every outlet, paused ones too, with its stored story count and its accounts' counts.
create function public.admin_sources()
returns table (
  id uuid, slug text, name text, homepage_url text, domain text, paywalled boolean, active boolean,
  created_at timestamptz, item_count bigint, account_count bigint, active_account_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  select s.id, s.slug, s.name, s.homepage_url::text, s.domain, s.paywalled, s.active, s.created_at,
    (select count(*) from public.items i where i.source_id = s.id and i.platform = 'news'),
    (select count(*) from public.source_accounts a where a.source_id = s.id),
    (select count(*) from public.source_accounts a where a.source_id = s.id and a.active)
  from public.sources s
  order by s.name;
end;
$$;

-- Adds an outlet (p_id null) or changes one. The slug is fixed once the outlet exists.
create function public.admin_save_source(
  p_id uuid, p_slug text, p_name text, p_homepage_url text, p_domain text, p_paywalled boolean
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_name text := trim(coalesce(p_name, ''));
  v_domain text := public.bare_domain(p_domain);
  v_home text := trim(coalesce(p_homepage_url, ''));
begin
  perform public.require_admin();
  if length(v_name) not between 1 and 200 or v_domain !~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$'
    or v_home !~ '^https?://' or p_paywalled is null then
    raise exception 'the outlet needs a name, a homepage and a domain' using errcode = '22023';
  end if;
  if p_id is null then
    if p_slug is null or p_slug !~ '^[a-z0-9][a-z0-9-]*$' or length(p_slug) > 100 then
      raise exception 'the short name may use lower-case letters, digits and dashes' using errcode = '22023';
    end if;
    if exists (select 1 from public.sources s where s.slug = p_slug) then
      raise exception 'another outlet already uses the short name %', p_slug using errcode = '23505';
    end if;
    insert into public.sources (slug, name, homepage_url, domain, paywalled)
    values (p_slug, v_name, v_home, v_domain, p_paywalled)
    returning id into v_id;
  else
    update public.sources
    set name = v_name, homepage_url = v_home, domain = v_domain, paywalled = p_paywalled
    where id = p_id
    returning id into v_id;
    if v_id is null then
      raise exception 'that outlet is no longer listed' using errcode = 'P0002';
    end if;
  end if;
  return v_id;
end;
$$;

create function public.admin_set_source_active(p_id uuid, p_active boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  update public.sources set active = p_active where id = p_id;
  if not found then
    raise exception 'that outlet is no longer listed' using errcode = 'P0002';
  end if;
end;
$$;

-- Removes an outlet after its name is typed: its accounts, stories, posts and follows go too,
-- as `source-admin remove` does.
create function public.admin_remove_source(p_id uuid, p_confirm_name text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  perform public.require_admin();
  select s.name into v_name from public.sources s where s.id = p_id;
  if v_name is null then
    raise exception 'that outlet is no longer listed' using errcode = 'P0002';
  end if;
  if trim(coalesce(p_confirm_name, '')) <> v_name then
    raise exception 'type the outlet''s name to remove it' using errcode = '22023';
  end if;
  delete from public.sources where id = p_id;
end;
$$;

-- Adds a Bluesky account the app has looked up; the proof rules match the command-line tool.
create function public.admin_add_account(p_source_id uuid, p_did text, p_handle text, p_evidence text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_domain text;
  v_taken text;
  v_id uuid;
begin
  perform public.require_admin();
  select s.domain into v_domain from public.sources s where s.id = p_source_id;
  if v_domain is null then
    raise exception 'that outlet is no longer listed' using errcode = 'P0002';
  end if;
  if p_evidence is null or p_evidence not in ('domain_handle', 'bluesky_verified', 'unverified')
    or p_did is null or p_did !~ '^did:[a-z0-9]+:[A-Za-z0-9._:%-]+$' then
    raise exception 'the account needs a Bluesky id and a proof' using errcode = '22023';
  end if;
  perform public.check_account_proof(p_handle, p_evidence, v_domain);
  select s.name into v_taken
  from public.source_accounts a join public.sources s on s.id = a.source_id
  where a.did = p_did;
  if v_taken is not null then
    raise exception 'that Bluesky account already belongs to %', v_taken using errcode = '23505';
  end if;
  insert into public.source_accounts (source_id, did, handle, evidence, checked_at)
  values (p_source_id, p_did, p_handle, p_evidence::public.account_evidence, now())
  returning id into v_id;
  return v_id;
end;
$$;

-- Runs and errors (read-only) ---------------------------------------------------------------

create function public.admin_runs(p_before timestamptz default null, p_limit integer default 50)
returns table (
  id uuid, service text, started_at timestamptz, finished_at timestamptz, status text,
  items_seen integer, items_written integer, error_summary text, failing_accounts bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  if p_limit is null or p_limit not between 1 and 200 then
    raise exception 'ask for 1 to 200 passes' using errcode = '22023';
  end if;
  return query
  select r.id, r.service::text, r.started_at, r.finished_at, r.status::text, r.items_seen,
    r.items_written, r.error_summary,
    (select count(*) from public.account_runs ar where ar.worker_run_id = r.id and ar.status <> 'ok')
  from public.worker_runs r
  where p_before is null or r.started_at < p_before
  order by r.started_at desc
  limit p_limit;
end;
$$;

-- Each account's result in one pass.
create function public.admin_run_accounts(p_run uuid)
returns table (
  id uuid, handle text, source_name text, status text, started_at timestamptz,
  finished_at timestamptz, posts_seen integer, items_created integer, items_updated integer,
  posts_recorded integer, skipped jsonb, latency_ms integer, error_message text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  select ar.id, a.handle, s.name, ar.status::text, ar.started_at, ar.finished_at, ar.posts_seen,
    ar.items_created, ar.items_updated, ar.posts_recorded, ar.skipped, ar.latency_ms, ar.error_message
  from public.account_runs ar
  join public.source_accounts a on a.id = ar.account_id
  join public.sources s on s.id = a.source_id
  where ar.worker_run_id = p_run
  order by (ar.status = 'ok'), s.name, a.handle;
end;
$$;

create function public.admin_pipeline_errors()
returns table (
  id uuid, service text, error_type text, top_frame text, message text, occurrences integer,
  first_seen_at timestamptz, last_seen_at timestamptz, triage_status text, pr_url text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  select e.id, e.service::text, e.error_type, e.top_frame, e.message, e.occurrences, e.first_seen_at,
    e.last_seen_at, e.triage_status::text, e.pr_url::text
  from public.pipeline_errors e
  order by e.last_seen_at desc;
end;
$$;

create function public.admin_pipeline_error(p_id uuid)
returns table (
  id uuid, service text, error_type text, top_frame text, message text, traceback text,
  occurrences integer, first_seen_at timestamptz, last_seen_at timestamptz, triage_status text,
  pr_url text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  select e.id, e.service::text, e.error_type, e.top_frame, e.message, e.traceback, e.occurrences,
    e.first_seen_at, e.last_seen_at, e.triage_status::text, e.pr_url::text
  from public.pipeline_errors e
  where e.id = p_id;
end;
$$;

-- Users -------------------------------------------------------------------------------------
-- Account facts only: never anything a user reads or receives.

create function public.admin_users()
returns table (
  id uuid, email text, created_at timestamptz, last_sign_in_at timestamptz,
  outlets_followed bigint, gmail_connected boolean, is_admin boolean, is_owner boolean,
  suspended_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  select u.id, u.email::text, u.created_at, u.last_sign_in_at,
    (select count(*) from public.reader_sources rs where rs.owner_id = u.id),
    exists (select 1 from public.gmail_accounts g where g.owner_id = u.id),
    ad.user_id is not null, coalesce(ad.is_owner, false), su.suspended_at
  from auth.users u
  left join public.admins ad on ad.user_id = u.id
  left join public.suspensions su on su.user_id = u.id
  order by coalesce(ad.is_owner, false) desc, (ad.user_id is not null) desc, u.created_at;
end;
$$;

-- Refuses an action on an administrator or the owner, and on an account that does not exist.
create function public.require_reader_target(p_user uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from auth.users u where u.id = p_user) then
    raise exception 'that account no longer exists' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.admins a where a.user_id = p_user) then
    raise exception 'administrators cannot be suspended or deleted' using errcode = '42501', hint = 'admin';
  end if;
end;
$$;

create function public.admin_set_admin(p_user uuid, p_admin boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.require_owner();
  if not exists (select 1 from auth.users u where u.id = p_user) then
    raise exception 'that account no longer exists' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.admins a where a.user_id = p_user and a.is_owner) then
    raise exception 'the owner cannot be changed' using errcode = '42501', hint = 'owner';
  end if;
  if p_admin then
    if exists (select 1 from public.suspensions s where s.user_id = p_user) then
      raise exception 'unsuspend the account before making it an administrator' using errcode = '22023';
    end if;
    insert into public.admins (user_id) values (p_user) on conflict (user_id) do nothing;
  else
    delete from public.admins where user_id = p_user;
  end if;
end;
$$;

-- Blocks sign-in (Auth's banned_until), ends every session, and refuses each request at once.
create function public.admin_suspend_user(p_user uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  perform public.require_reader_target(p_user);
  insert into public.suspensions (user_id, suspended_by) values (p_user, (select auth.uid()))
  on conflict (user_id) do nothing;
  update auth.users set banned_until = 'infinity' where id = p_user;
  delete from auth.sessions where user_id = p_user;
end;
$$;

create function public.admin_unsuspend_user(p_user uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  perform public.require_reader_target(p_user);
  delete from public.suspensions where user_id = p_user;
  update auth.users set banned_until = null where id = p_user;
end;
$$;

-- Deletes an account and everything it owns after its email is typed. Every reader table
-- cascades from auth.users; the Vault and storage clean-up triggers handle tokens and images.
create function public.admin_delete_user(p_user uuid, p_confirm_email text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  perform public.require_reader_target(p_user);
  if not exists (select 1 from auth.users u
                 where u.id = p_user and lower(u.email) = lower(trim(coalesce(p_confirm_email, '')))) then
    raise exception 'type the account''s email to delete it' using errcode = '22023';
  end if;
  delete from auth.users where id = p_user;
end;
$$;

-- Grants ------------------------------------------------------------------------------------

revoke all on function public.guard_admin_owner() from public, anon, authenticated;
revoke all on function public.require_owner() from public, anon, authenticated;
revoke all on function public.require_reader_target(uuid) from public, anon, authenticated;
revoke all on function public.admin_me() from public, anon;
revoke all on function public.is_suspended() from public;
revoke all on function public.check_request() from public;
revoke all on function public.admin_sources() from public, anon;
revoke all on function public.admin_save_source(uuid, text, text, text, text, boolean) from public, anon;
revoke all on function public.admin_set_source_active(uuid, boolean) from public, anon;
revoke all on function public.admin_remove_source(uuid, text) from public, anon;
revoke all on function public.admin_add_account(uuid, text, text, text) from public, anon;
revoke all on function public.admin_runs(timestamptz, integer) from public, anon;
revoke all on function public.admin_run_accounts(uuid) from public, anon;
revoke all on function public.admin_pipeline_errors() from public, anon;
revoke all on function public.admin_pipeline_error(uuid) from public, anon;
revoke all on function public.admin_users() from public, anon;
revoke all on function public.admin_set_admin(uuid, boolean) from public, anon;
revoke all on function public.admin_suspend_user(uuid) from public, anon;
revoke all on function public.admin_unsuspend_user(uuid) from public, anon;
revoke all on function public.admin_delete_user(uuid, text) from public, anon;

grant execute on function public.is_suspended() to anon, authenticated, service_role;
grant execute on function public.check_request() to anon, authenticated, service_role;
grant execute on function public.admin_me() to authenticated;
grant execute on function public.admin_sources() to authenticated;
grant execute on function public.admin_save_source(uuid, text, text, text, text, boolean) to authenticated;
grant execute on function public.admin_set_source_active(uuid, boolean) to authenticated;
grant execute on function public.admin_remove_source(uuid, text) to authenticated;
grant execute on function public.admin_add_account(uuid, text, text, text) to authenticated;
grant execute on function public.admin_runs(timestamptz, integer) to authenticated;
grant execute on function public.admin_run_accounts(uuid) to authenticated;
grant execute on function public.admin_pipeline_errors() to authenticated;
grant execute on function public.admin_pipeline_error(uuid) to authenticated;
grant execute on function public.admin_users() to authenticated;
grant execute on function public.admin_set_admin(uuid, boolean) to authenticated;
grant execute on function public.admin_suspend_user(uuid) to authenticated;
grant execute on function public.admin_unsuspend_user(uuid) to authenticated;
grant execute on function public.admin_delete_user(uuid, text) to authenticated;
