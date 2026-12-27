-- Spec 123: learn short-link services from outlets' own accounts, keep a week's record of skipped
-- link posts, and read an outlet's past week again. Service role only, except the admin functions.

create domain public.short_link_service_kind as text
  check (value in ('own', 'general'));
create domain public.outlet_short_link_state as text
  check (value in ('checking', 'confirmed', 'set_aside'));
create domain public.host_name as text
  check (length(value) <= 253 and value ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$');

-- Every short-link service the news job follows for any outlet.
create table public.short_link_services (
  host public.host_name primary key,
  kind public.short_link_service_kind not null,
  learned_at timestamptz not null default now()
);

-- The starting set (links.py holds the same 11; a worker test compares them).
insert into public.short_link_services (host, kind) values
  ('bit.ly', 'general'),
  ('bloom.bg', 'own'),
  ('buff.ly', 'general'),
  ('chicagotrib.net', 'own'),
  ('mrf.lu', 'general'),
  ('nyti.ms', 'own'),
  ('on.wsj.com', 'own'),
  ('theatln.tc', 'own'),
  ('trib.al', 'general'),
  ('visitlink.me', 'general'),
  ('wapo.st', 'own');

-- What is known about one address for one outlet.
create table public.outlet_short_links (
  source_id uuid not null references public.sources (id) on delete cascade,
  host public.host_name not null,
  state public.outlet_short_link_state not null default 'checking',
  links text[] not null default '{}'
    check (cardinality(links) <= 3 and array_position(links, null) is null),
  asked_at timestamptz,
  check_requested_at timestamptz check (check_requested_at is null or state = 'checking'),
  primary key (source_id, host)
);
create index outlet_short_links_host_idx on public.outlet_short_links (host);

-- A post skipped because of its link: never its text, headline or image. Kept 7 days.
create table public.skipped_links (
  uri text primary key
    check (length(uri) <= 300 and uri ~ '^at://did:[a-z0-9]+:[^/\s]+/app\.bsky\.feed\.post/[^/\s]+$'),
  account_id uuid not null references public.source_accounts (id) on delete cascade,
  url public.http_url not null,
  site text not null check (length(site) between 1 and 253),
  reason text not null check (reason in ('off_domain', 'unresolved_link')),
  posted_at timestamptz not null
);
create index skipped_links_account_idx on public.skipped_links (account_id, posted_at);
create index skipped_links_posted_idx on public.skipped_links (posted_at);

alter table public.short_link_services enable row level security;
alter table public.outlet_short_links enable row level security;
alter table public.skipped_links enable row level security;
revoke all on table public.short_link_services, public.outlet_short_links, public.skipped_links
  from anon, authenticated;

-- When set, the next read goes back 7 days and then clears it. Set once for every account now, so
-- stories already missed come back (FR-012).
alter table public.source_accounts add column reread_requested_at timestamptz;
update public.source_accounts set reread_requested_at = now();

-- A new domain changes which links are the outlet's own.
create function public.reread_after_domain_change() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.source_accounts set reread_requested_at = now() where source_id = new.id;
  return null;
end;
$$;
revoke all on function public.reread_after_domain_change() from public, anon, authenticated;
create trigger sources_domain_changed after update of domain on public.sources
  for each row when (old.domain is distinct from new.domain)
  execute function public.reread_after_domain_change();

-- The news job saw a service lead to the outlet's own site: remember it in one step.
create function public.learn_short_link_service(
  p_source_id uuid, p_host text, p_link text, p_general boolean, p_reread boolean
)
returns void
language plpgsql
volatile
security invoker
set search_path = ''
as $$
begin
  insert into public.short_link_services (host, kind)
  values (p_host, case when p_general then 'general' else 'own' end)
  on conflict (host) do nothing;
  insert into public.outlet_short_links as o (source_id, host, state, links, asked_at)
  values (p_source_id, p_host, 'confirmed', array[p_link], now())
  on conflict (source_id, host) do update set
    state = 'confirmed', links = excluded.links, asked_at = excluded.asked_at,
    check_requested_at = null;
  update public.short_link_services s set kind = 'general'
  where s.host = p_host and s.kind = 'own' and (
    select count(*) from public.outlet_short_links o where o.host = p_host and o.state = 'confirmed'
  ) >= 2;
  if p_reread then
    update public.source_accounts set reread_requested_at = now() where source_id = p_source_id;
  end if;
end;
$$;
revoke all on function public.learn_short_link_service(uuid, text, text, boolean, boolean)
  from public, anon, authenticated;
grant execute on function public.learn_short_link_service(uuid, text, text, boolean, boolean)
  to service_role;

-- Admin ------------------------------------------------------------------------------------

-- As before, with the past week's link posts, how many were skipped, and where most of those went.
drop function public.admin_accounts();
create function public.admin_accounts()
returns table (
  id uuid, source_id uuid, source_name text, source_domain text, source_active boolean,
  did text, handle text, active boolean, evidence text, checked_at timestamptz,
  last_success_at timestamptz, last_item_at timestamptz, consecutive_failures integer,
  handle_mismatch_since timestamptz, item_count bigint,
  link_posts bigint, links_skipped bigint, skipped_site text, site_check text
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
    (select count(*) from public.items i where i.source_id = s.id and i.platform = 'news'),
    kept.posts + coalesce(gone.posts, 0), coalesce(gone.posts, 0), gone.site,
    (select case when o.check_requested_at is null then 'unconfirmed' else 'requested' end
     from public.outlet_short_links o
     where o.source_id = s.id and o.host = gone.site and o.state <> 'confirmed')
  from public.source_accounts a
  join public.sources s on s.id = a.source_id
  cross join lateral (
    select count(*) as posts from public.item_posts p
    where p.account_id = a.id and p.posted_at > now() - interval '7 days'
  ) kept
  left join lateral (
    select sum(count(*)) over ()::bigint as posts, k.site
    from public.skipped_links k
    where k.account_id = a.id and k.posted_at > now() - interval '7 days'
    group by k.site
    order by count(*) desc, k.site
    limit 1
  ) gone on true
  order by s.name, a.handle;
end;
$$;

-- As before, with the services confirmed for the outlet.
drop function public.admin_sources();
create function public.admin_sources()
returns table (
  id uuid, slug text, name text, homepage_url text, domain text, paywalled boolean, active boolean,
  created_at timestamptz, item_count bigint, account_count bigint, active_account_count bigint,
  short_links text[]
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
    (select count(*) from public.source_accounts a where a.source_id = s.id and a.active),
    array(select o.host::text from public.outlet_short_links o
      where o.source_id = s.id and o.state = 'confirmed' order by o.host)
  from public.sources s
  order by s.name;
end;
$$;

-- The services News reader follows, for the note in Add outlet.
create function public.admin_short_link_services()
returns table (host text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query select k.host::text from public.short_link_services k order by k.host;
end;
$$;

-- Check again: forget the tried links, and ask at the next pass.
create function public.admin_check_short_link(p_source_id uuid, p_host text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  update public.outlet_short_links set
    state = 'checking', links = '{}', asked_at = null, check_requested_at = now()
  where source_id = p_source_id and host = p_host and state <> 'confirmed';
  if not found then
    raise exception 'there is nothing to check for that address' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.admin_accounts() from public, anon;
revoke all on function public.admin_sources() from public, anon;
revoke all on function public.admin_short_link_services() from public, anon;
revoke all on function public.admin_check_short_link(uuid, text) from public, anon;
grant execute on function public.admin_accounts() to authenticated;
grant execute on function public.admin_sources() to authenticated;
grant execute on function public.admin_short_link_services() to authenticated;
grant execute on function public.admin_check_short_link(uuid, text) to authenticated;
