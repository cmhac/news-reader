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

-- Adds an account under an outlet, or creates the outlet and the account together.
create function public.admin_add_account(
  p_source_id uuid, p_new_source jsonb, p_did text, p_handle text, p_evidence text
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_source public.sources;
  v_listed text;
  v_base text;
  v_slug text;
  v_n integer := 1;
  v_id uuid;
begin
  perform public.require_admin();
  select s.name into v_listed
  from public.source_accounts a join public.sources s on s.id = a.source_id
  where a.did = p_did;
  if v_listed is not null then
    raise exception 'that account is already listed under %', v_listed using errcode = '23505';
  end if;
  if p_source_id is not null then
    select * into v_source from public.sources where id = p_source_id;
    if not found then
      raise exception 'no outlet with that id' using errcode = 'P0002';
    end if;
  elsif p_new_source is not null then
    v_base := left(trim(both '-' from regexp_replace(lower(coalesce(p_new_source->>'name', '')), '[^a-z0-9]+', '-', 'g')), 90);
    if v_base = '' then
      v_base := 'outlet';
    end if;
    v_slug := v_base;
    while exists (select 1 from public.sources where slug = v_slug) loop
      v_n := v_n + 1;
      v_slug := v_base || '-' || v_n;
    end loop;
    insert into public.sources (slug, name, homepage_url, domain, paywalled, active)
    values (
      v_slug, p_new_source->>'name', p_new_source->>'homepage_url',
      lower(trim(p_new_source->>'domain')), (p_new_source->>'paywalled')::boolean, true)
    returning * into v_source;
  else
    raise exception 'an outlet or a new outlet is required' using errcode = '22023';
  end if;
  perform public.check_account_proof(p_handle, p_evidence, v_source.domain);
  insert into public.source_accounts (source_id, did, handle, active, evidence, checked_at)
  values (v_source.id, p_did, p_handle, true, p_evidence, now())
  returning source_accounts.id into v_id;
  return v_id;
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
revoke all on function public.admin_add_account(uuid, jsonb, text, text, text) from public, anon;
revoke all on function public.admin_set_account_active(uuid, boolean) from public, anon;
revoke all on function public.admin_remove_account(uuid) from public, anon;
revoke all on function public.admin_update_account_handle(uuid, text, text) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_accounts() to authenticated;
grant execute on function public.admin_add_account(uuid, jsonb, text, text, text) to authenticated;
grant execute on function public.admin_set_account_active(uuid, boolean) to authenticated;
grant execute on function public.admin_remove_account(uuid) to authenticated;
grant execute on function public.admin_update_account_handle(uuid, text, text) to authenticated;
