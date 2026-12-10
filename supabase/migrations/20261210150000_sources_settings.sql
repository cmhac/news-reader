-- Spec 024 sources and settings: administrators manage outlets' Bluesky accounts from the app
-- through admin-only functions, and each reader can hide outlets from their own feed.
-- Schemas: packages/contracts/schemas (admin, reader-hidden-source, feed-entry).
-- Rules: specs/024-sources-settings/data-model.md.

-- Who may change the shared catalogue. Rows are added by hand; nobody reads it but is_admin().
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on table public.admins from anon, authenticated;

-- Outlets a reader hid from their own feed. No row means shown, so new outlets show by default.
create table public.reader_hidden_sources (
  owner_id uuid not null references auth.users (id) on delete cascade,
  source_id uuid not null references public.sources (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, source_id)
);
create index reader_hidden_sources_source_idx on public.reader_hidden_sources (source_id);
alter table public.reader_hidden_sources enable row level security;
revoke all on table public.reader_hidden_sources from anon, authenticated;
grant select, insert, delete on public.reader_hidden_sources to authenticated;
create policy reader_hidden_sources_select on public.reader_hidden_sources for select to authenticated
  using (owner_id = (select auth.uid()));
create policy reader_hidden_sources_insert on public.reader_hidden_sources for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy reader_hidden_sources_delete on public.reader_hidden_sources for delete to authenticated
  using (owner_id = (select auth.uid()));

-- The feed view says whether the caller hid the entry's outlet. The unfiltered feed asks for
-- hidden = false; a feed filtered to one outlet shows it anyway.
create or replace view public.feed_items with (security_invoker = true) as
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
  (h.source_id is not null) as hidden
from public.items i
left join public.reader_item_state s
  on s.item_id = i.id and s.owner_id = (select auth.uid())
left join public.sources src on src.id = i.source_id
left join public.newsletter_senders ns on ns.id = i.sender_id
left join public.reader_hidden_sources h
  on h.source_id = i.source_id and h.owner_id = (select auth.uid())
where i.platform in ('news', 'newsletter', 'bluesky');

revoke all on public.feed_items from anon, authenticated;
grant select on public.feed_items to authenticated;

-- Counts gain `hidden` (the return type changes, so the function is replaced).
drop function public.feed_unread_counts();
create function public.feed_unread_counts()
returns table (
  source_id uuid, sender_id uuid, source_name text, source_kind text, unread bigint, total bigint,
  hidden boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select k.source_id, k.sender_id, max(k.source_name), k.source_kind,
    count(*) filter (where k.unread), count(*) filter (where k.item),
    coalesce(bool_or(k.hidden), false)
  from (
    select f.source_id, f.sender_id, f.source_name, f.source_kind, not f.is_read as unread,
      true as item, f.hidden
    from public.feed_items f
    union all
    select s.id, null, s.name, 'outlet', false, false,
      exists (
        select 1 from public.reader_hidden_sources h
        where h.source_id = s.id and h.owner_id = (select auth.uid())
      )
    from public.sources s
    where s.active
    union all
    select null, ns.id, coalesce(ns.display_name, ns.address), 'newsletter', false, false, false
    from public.newsletter_senders ns
    where ns.owner_id = (select auth.uid()) and ns.status = 'approved'
  ) k
  group by k.source_id, k.sender_id, k.source_kind
  order by k.source_kind, max(k.source_name);
$$;
revoke all on function public.feed_unread_counts() from public, anon, authenticated;
grant execute on function public.feed_unread_counts() to authenticated;

-- "Mark all read" on the whole feed skips outlets the reader hid.
create or replace function public.mark_all_read(p_up_to timestamptz, p_source_id uuid default null, p_sender_id uuid default null)
returns setof uuid
language plpgsql
volatile
security invoker
set search_path = ''
as $$
begin
  if p_source_id is not null and p_sender_id is not null then
    raise exception 'mark_all_read takes an outlet or a sender, not both' using errcode = '22023';
  end if;
  return query
  insert into public.reader_item_state (owner_id, item_id)
  select (select auth.uid()), f.id
  from public.feed_items f
  where not f.is_read
    and f.feed_time <= p_up_to
    and (p_source_id is null or f.source_id = p_source_id)
    and (p_sender_id is null or f.sender_id = p_sender_id)
    and (p_source_id is not null or not f.hidden)
  on conflict (owner_id, item_id) do nothing
  returning item_id;
end;
$$;

-- Administrators ---------------------------------------------------------------------------

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
$$;

create function public.require_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.admins a where a.user_id = (select auth.uid())) then
    raise exception 'only an administrator can change sources' using errcode = '42501';
  end if;
end;
$$;

-- True when the handle is the domain or under it (the ingest's `on_domain` rule).
create function public.handle_on_domain(p_handle text, p_domain text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when coalesce(p_handle, '') = '' or coalesce(p_domain, '') = '' then false
    else regexp_replace(lower(p_handle), '^www\.', '') = regexp_replace(rtrim(lower(trim(p_domain)), '.'), '^www\.', '')
      or regexp_replace(lower(p_handle), '^www\.', '')
        like '%.' || regexp_replace(rtrim(lower(trim(p_domain)), '.'), '^www\.', '')
  end;
$$;

-- Refuses a domain proof that the handle does not carry; other proofs come from Bluesky.
create function public.check_account_proof(p_handle text, p_evidence text, p_domain text)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_handle is null or length(p_handle) not between 1 and 253 or p_handle !~ '^[a-z0-9.-]+$' then
    raise exception 'the handle is not a valid Bluesky handle' using errcode = '22023';
  end if;
  if p_evidence = 'domain_handle' and not public.handle_on_domain(p_handle, p_domain) then
    raise exception 'the handle % is not on the outlet''s domain %', p_handle, p_domain using errcode = '22023';
  end if;
end;
$$;

-- Every account with its outlet, reading health and the outlet's stored item count.
create function public.admin_accounts()
returns table (
  id uuid, source_id uuid, source_name text, source_domain text, source_active boolean,
  did text, handle text, active boolean, evidence text, checked_at timestamptz,
  last_success_at timestamptz, last_item_at timestamptz, consecutive_failures integer,
  handle_mismatch_since timestamptz, item_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  select a.id, s.id, s.name, s.domain, s.active, a.did::text, a.handle, a.active, a.evidence::text,
    a.checked_at, a.last_success_at, a.last_item_at, a.consecutive_failures,
    a.handle_mismatch_since,
    (select count(*) from public.items i where i.source_id = s.id and i.platform = 'news')
  from public.source_accounts a
  join public.sources s on s.id = a.source_id
  order by s.name, a.handle;
end;
$$;

create function public.admin_set_account_active(p_id uuid, p_active boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  update public.source_accounts set active = p_active where id = p_id;
  if not found then
    raise exception 'that account is no longer listed' using errcode = 'P0002';
  end if;
end;
$$;

-- Removes an account. Its items stay; its posts lose the link (existing foreign keys).
create function public.admin_remove_account(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  delete from public.source_accounts where id = p_id;
  if not found then
    raise exception 'that account is no longer listed' using errcode = 'P0002';
  end if;
end;
$$;

-- Stores a handle checked with Bluesky and clears a handle mismatch, so reading resumes.
create function public.admin_update_account_handle(p_id uuid, p_handle text, p_evidence text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_domain text;
begin
  perform public.require_admin();
  select s.domain into v_domain
  from public.source_accounts a join public.sources s on s.id = a.source_id
  where a.id = p_id;
  if v_domain is null then
    raise exception 'that account is no longer listed' using errcode = 'P0002';
  end if;
  perform public.check_account_proof(p_handle, p_evidence, v_domain);
  update public.source_accounts
  set handle = p_handle, evidence = p_evidence, checked_at = now(), handle_mismatch_since = null
  where id = p_id;
end;
$$;

revoke all on function public.is_admin() from public, anon;
revoke all on function public.require_admin() from public, anon, authenticated;
revoke all on function public.handle_on_domain(text, text) from public, anon, authenticated;
revoke all on function public.check_account_proof(text, text, text) from public, anon, authenticated;
revoke all on function public.admin_accounts() from public, anon;
revoke all on function public.admin_set_account_active(uuid, boolean) from public, anon;
revoke all on function public.admin_remove_account(uuid) from public, anon;
revoke all on function public.admin_update_account_handle(uuid, text, text) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_accounts() to authenticated;
grant execute on function public.admin_set_account_active(uuid, boolean) to authenticated;
grant execute on function public.admin_remove_account(uuid) to authenticated;
grant execute on function public.admin_update_account_handle(uuid, text, text) to authenticated;

-- Outlet requests (spec 024 update, story 7) ----------------------------------------------
-- Readers never add outlets: they ask, and the administrator adds outlets with the CLI.

create table public.outlet_requests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 120),
  website text not null check (length(website) between 1 and 300),
  domain text not null check (domain ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$'),
  note text check (note is null or length(note) <= 500),
  status text not null default 'waiting' check (status in ('waiting', 'added', 'not_added')),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  check ((status = 'waiting') = (answered_at is null))
);
create unique index outlet_requests_waiting_idx on public.outlet_requests (owner_id, domain)
  where status = 'waiting';
create index outlet_requests_domain_idx on public.outlet_requests (domain) where status = 'waiting';
alter table public.outlet_requests enable row level security;
revoke all on table public.outlet_requests from anon, authenticated;
grant select on public.outlet_requests to authenticated;
create policy outlet_requests_select on public.outlet_requests for select to authenticated
  using (owner_id = (select auth.uid()));

-- The bare web domain of what a reader typed: no scheme, www., port, path or trailing dot.
create function public.bare_domain(p_website text)
returns text
language sql
immutable
set search_path = ''
as $$
  select rtrim(regexp_replace(split_part(split_part(split_part(split_part(
    regexp_replace(lower(trim(coalesce(p_website, ''))), '^[a-z][a-z0-9+.-]*://', ''),
    '/', 1), '?', 1), '#', 1), ':', 1), '^www\.', ''), '.');
$$;

-- Stores a waiting request for the caller after the checks a reader cannot make alone.
create function public.request_outlet(p_name text, p_website text, p_note text default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_name text := trim(coalesce(p_name, ''));
  v_site text := trim(coalesce(p_website, ''));
  v_note text := nullif(trim(coalesce(p_note, '')), '');
  v_domain text := public.bare_domain(p_website);
  v_listed text;
  v_id uuid;
begin
  if v_me is null then
    raise exception 'sign in to request an outlet' using errcode = '42501';
  end if;
  if length(v_name) not between 1 and 120 or length(v_site) not between 1 and 300
    or coalesce(length(v_note), 0) > 500 or v_domain !~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$' then
    raise exception 'the request needs a name and a website' using errcode = '22023';
  end if;
  select s.name into v_listed from public.sources s
  where public.bare_domain(s.domain) = v_domain limit 1;
  if v_listed is not null then
    raise exception '% is already in the list', v_listed using errcode = '23505', hint = 'listed';
  end if;
  if exists (select 1 from public.outlet_requests r
             where r.owner_id = v_me and r.domain = v_domain and r.status = 'waiting') then
    raise exception 'you already asked for %', v_domain using errcode = '23505', hint = 'asked';
  end if;
  if (select count(*) from public.outlet_requests r
      where r.owner_id = v_me and r.status = 'waiting') >= 10 then
    raise exception 'you have 10 requests waiting' using errcode = '54000';
  end if;
  insert into public.outlet_requests (owner_id, name, website, domain, note)
  values (v_me, v_name, v_site, v_domain, v_note)
  returning id into v_id;
  return v_id;
end;
$$;

-- Every waiting request, newest first, with the asking reader's email (administrator only).
create function public.admin_outlet_requests()
returns table (
  id uuid, domain text, name text, website text, note text, owner_email text, created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  select r.id, r.domain, r.name, r.website, r.note, u.email::text, r.created_at
  from public.outlet_requests r
  join auth.users u on u.id = r.owner_id
  where r.status = 'waiting'
  order by r.created_at desc;
end;
$$;

-- Answers every waiting request for a domain; returns how many were answered.
create function public.admin_answer_outlet_requests(p_domain text, p_status text)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  perform public.require_admin();
  if p_status not in ('added', 'not_added') then
    raise exception 'the answer must be added or not_added' using errcode = '22023';
  end if;
  update public.outlet_requests
  set status = p_status, answered_at = now()
  where domain = p_domain and status = 'waiting';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.bare_domain(text) from public, anon, authenticated;
revoke all on function public.request_outlet(text, text, text) from public, anon;
revoke all on function public.admin_outlet_requests() from public, anon;
revoke all on function public.admin_answer_outlet_requests(text, text) from public, anon;
grant execute on function public.request_outlet(text, text, text) to authenticated;
grant execute on function public.admin_outlet_requests() to authenticated;
grant execute on function public.admin_answer_outlet_requests(text, text) to authenticated;
