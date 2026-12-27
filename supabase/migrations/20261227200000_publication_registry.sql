-- Spec 124: the publication registry. Each outlet has domain rules in place of one domain, and
-- stories that enough different people share on Bluesky may be added to it. Every new table is
-- closed to readers: the news job uses the service role, administrators use the admin functions.

create domain public.shared_story_state as text check (value in ('counting', 'added', 'removed'));
create domain public.item_route as text check (value in ('account', 'shares'));
create domain public.domain_added_by as text check (value in ('main', 'admin', 'suggestion', 'automatic'));
-- Empty, or whole path parts in lower case with no slash at the end: '/athletic'.
create domain public.site_section as text
  check (length(value) <= 300 and value ~ '^(/[^/\s?#]+)*$' and value = lower(value));

-- Tables ------------------------------------------------------------------------------------

create table public.source_domains (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.sources (id) on delete cascade,
  host public.host_name not null check (host !~ '^www\.'),
  section public.site_section not null default '',
  belongs boolean not null default true,
  added_by public.domain_added_by not null default 'admin',
  created_at timestamptz not null default now(),
  unique (source_id, host, section),
  check (added_by <> 'main' or (belongs and section = ''))
);
create unique index source_domains_owner_idx on public.source_domains (host, section) where belongs;
create unique index source_domains_main_idx on public.source_domains (source_id) where added_by = 'main';

create table public.source_settings (
  source_id uuid primary key references public.sources (id) on delete cascade,
  keep_other_sites boolean not null default false,
  share_minimum smallint not null default 3 check (share_minimum in (2, 3, 4, 5, 10)),
  updated_at timestamptz not null default now()
);

-- Official link posts a day, by site and first section. An empty host counts the links that can't
-- be suggested: covered by a rule, or a short link.
create table public.source_link_counts (
  source_id uuid not null references public.sources (id) on delete cascade,
  day date not null,
  host text not null check (host = '' or (length(host) <= 253 and host ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$')),
  section public.site_section not null default '',
  posts integer not null check (posts > 0),
  primary key (source_id, day, host, section)
);

create table public.ignored_domains (
  source_id uuid not null references public.sources (id) on delete cascade,
  host public.host_name not null,
  section public.site_section not null default '',
  created_at timestamptz not null default now(),
  primary key (source_id, host, section)
);

create table public.shared_stories (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.sources (id) on delete cascade,
  url public.http_url not null,
  story_date date not null,
  first_shared_at timestamptz not null,
  people integer not null default 0 check (people >= 0),
  title text check (length(title) between 1 and 3000),
  description text check (length(description) <= 1000),
  state public.shared_story_state not null default 'counting',
  item_id uuid references public.items (id) on delete set null,
  added_at timestamptz,
  removed_at timestamptz,
  unique (source_id, url)
);
create index shared_stories_first_idx on public.shared_stories (first_shared_at);
create index shared_stories_item_idx on public.shared_stories (item_id) where item_id is not null;

-- One person who shared one story: a keyed hash of the account's id, kept 7 days.
create table public.story_sharers (
  story_id uuid not null references public.shared_stories (id) on delete cascade,
  sharer text not null check (sharer ~ '^[0-9a-f]{64}$'),
  shared_at timestamptz not null,
  title text not null check (length(title) between 1 and 3000),
  title_key text not null check (length(title_key) between 1 and 3000),
  description text check (length(description) <= 1000),
  primary key (story_id, sharer)
);
create index story_sharers_shared_idx on public.story_sharers (shared_at);

-- How many people's previews carried a picture. Its code only: never whose it was.
create table public.story_pictures (
  story_id uuid not null references public.shared_stories (id) on delete cascade,
  cid text not null check (cid ~ '^[a-z0-9]{10,100}$'),
  people integer not null default 1 check (people > 0),
  first_at timestamptz not null,
  primary key (story_id, cid)
);

-- Which route added a story. A later route (publisher feeds) is one more value.
create table public.item_routes (
  item_id uuid primary key references public.items (id) on delete cascade,
  route public.item_route not null,
  added_at timestamptz not null default now()
);

create table public.shared_reads (
  id uuid primary key default gen_random_uuid(),
  worker_run_id uuid references public.worker_runs (id) on delete set null,
  started_at timestamptz not null,
  finished_at timestamptz not null,
  ok boolean not null,
  posts_read integer not null default 0 check (posts_read >= 0),
  links_matched integer not null default 0 check (links_matched >= 0),
  stories_added integer not null default 0 check (stories_added >= 0),
  read_through timestamptz,
  gap_from timestamptz,
  gap_to timestamptz,
  error_message text check (length(error_message) <= 2000),
  check ((gap_from is null) = (gap_to is null))
);
create index shared_reads_started_idx on public.shared_reads (started_at desc);
create index shared_reads_run_idx on public.shared_reads (worker_run_id) where worker_run_id is not null;

alter table public.source_accounts add column links_counted_at timestamptz;

alter table public.source_domains enable row level security;
alter table public.source_settings enable row level security;
alter table public.source_link_counts enable row level security;
alter table public.ignored_domains enable row level security;
alter table public.shared_stories enable row level security;
alter table public.story_sharers enable row level security;
alter table public.story_pictures enable row level security;
alter table public.item_routes enable row level security;
alter table public.shared_reads enable row level security;
revoke all on table public.source_domains, public.source_settings, public.source_link_counts,
  public.ignored_domains, public.shared_stories, public.story_sharers, public.story_pictures,
  public.item_routes, public.shared_reads from anon, authenticated;

-- Outlets and stories that exist already ----------------------------------------------------

insert into public.source_domains (source_id, host, added_by)
select s.id, public.bare_domain(s.domain), 'main' from public.sources s;
insert into public.source_settings (source_id) select s.id from public.sources s;
-- The outlets' own posts of the past 30 days were checked on Dec 27, 2026 (research R13). No
-- outlet needs another domain. Half of what Longreads posts is on other publishers' sites.
update public.source_settings set keep_other_sites = true
where source_id = (select s.id from public.sources s where s.slug = 'longreads');
insert into public.item_routes (item_id, route, added_at)
select i.id, 'account', i.created_at from public.items i where i.platform = 'news';

-- The main domain follows sources.domain, whoever writes it: Admin, the seed or source-admin.
create function public.keep_main_domain() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_host text := public.bare_domain(new.domain);
  v_owner text;
begin
  -- A site News reader gave to another outlet by itself makes way for the outlet it is home to.
  delete from public.source_domains d
  where d.host = v_host and d.added_by = 'automatic' and d.source_id <> new.id;
  select s.name into v_owner
  from public.source_domains d join public.sources s on s.id = d.source_id
  where d.host = v_host and d.section = '' and d.belongs and d.source_id <> new.id;
  if v_owner is not null then
    raise exception '% already belongs to %', v_host, v_owner using errcode = '23505';
  end if;
  delete from public.source_domains
  where source_id = new.id and (added_by = 'main' or (host = v_host and section = ''));
  insert into public.source_domains (source_id, host, added_by) values (new.id, v_host, 'main');
  insert into public.source_settings (source_id) values (new.id) on conflict do nothing;
  return null;
end;
$$;
revoke all on function public.keep_main_domain() from public, anon, authenticated;
create trigger sources_main_domain after insert or update of domain on public.sources
  for each row execute function public.keep_main_domain();

-- The news job ------------------------------------------------------------------------------

create function public.count_source_links(rows jsonb)
returns void
language sql
volatile
security invoker
set search_path = ''
as $$
  insert into public.source_link_counts as c (source_id, day, host, section, posts)
  select x.source_id, x.day, x.host, x.section, sum(x.posts)
  from jsonb_to_recordset(coalesce(rows, '[]'::jsonb))
    as x(source_id uuid, day date, host text, section text, posts integer)
  group by x.source_id, x.day, x.host, x.section
  on conflict (source_id, day, host, section) do update set posts = c.posts + excluded.posts;
$$;

-- As in spec 018, with the route recorded, and the outlet's own headline, summary and picture in
-- place of those from people's previews.
create or replace function public.ingest_news_posts(rows jsonb)
returns table (
  post_uri text, news_item_id uuid, item_created boolean, item_updated boolean, post_created boolean
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  r record;
  v_id uuid;
  v_first boolean;
begin
  for r in
    select x.* from jsonb_to_recordset(coalesce(rows, '[]'::jsonb)) as x(
      source_id uuid, account_id uuid, author_did text, url text, title text, description text,
      image_url text, uri text, posted_at timestamptz, text text, like_count integer,
      repost_count integer, reply_count integer, quote_count integer, counts_read_at timestamptz)
    order by x.posted_at, x.uri
  loop
    v_id := null;
    insert into public.items as i (
      platform, external_id, url, title, description, image_url, source_id, first_seen_at, feed_time)
    values (
      'news', r.url, r.url, r.title, r.description, r.image_url, r.source_id, now(),
      least(r.posted_at, now()))
    on conflict (source_id, external_id) where platform = 'news' do nothing
    returning i.id into v_id;
    item_created := v_id is not null;
    if item_created then
      insert into public.item_routes (item_id, route) values (v_id, 'account');
    else
      select i.id into strict v_id from public.items i
      where i.platform = 'news' and i.source_id = r.source_id and i.external_id = r.url
      for update;
    end if;
    -- No official post yet: what the item says came from people's previews.
    v_first := not item_created
      and not exists (select 1 from public.item_posts p where p.item_id = v_id);

    insert into public.item_posts as p (
      item_id, account_id, author_did, uri, posted_at, text, like_count, repost_count,
      reply_count, quote_count, counts_read_at)
    values (
      v_id, r.account_id, r.author_did, r.uri, r.posted_at, coalesce(r.text, ''),
      coalesce(r.like_count, 0), coalesce(r.repost_count, 0), coalesce(r.reply_count, 0),
      coalesce(r.quote_count, 0), r.counts_read_at)
    on conflict (uri) do nothing;
    post_created := found;

    item_updated := false;
    if not item_created and not exists (
      select 1 from public.item_posts p
      where p.item_id = v_id and p.uri <> r.uri and p.posted_at > r.posted_at
    ) then
      update public.items i set
        title = r.title,
        description = case when v_first then r.description else coalesce(r.description, i.description) end,
        image_url = coalesce(r.image_url, i.image_url)
      where i.id = v_id
        and (i.title, i.description, i.image_url) is distinct from
            (r.title, case when v_first then r.description else coalesce(r.description, i.description) end,
             coalesce(r.image_url, i.image_url));
      item_updated := found;
    end if;

    post_uri := r.uri;
    news_item_id := v_id;
    return next;
  end loop;
end;
$$;

-- Notes who shared what. A person counts once a story; what is known already changes nothing.
create function public.record_shares(rows jsonb)
returns void
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  r record;
  v_story uuid;
  v_state text;
begin
  for r in
    select x.* from jsonb_to_recordset(coalesce(rows, '[]'::jsonb)) as x(
      source_id uuid, url text, story_date date, sharer text, shared_at timestamptz, title text,
      title_key text, description text, cid text)
    join public.sources s on s.id = x.source_id and s.active
    order by x.source_id, x.url, x.shared_at
  loop
    insert into public.shared_stories as t (source_id, url, story_date, first_shared_at)
    values (r.source_id, r.url, r.story_date, r.shared_at)
    on conflict (source_id, url) do update set
      first_shared_at = case when t.state = 'counting'
        then least(t.first_shared_at, excluded.first_shared_at) else t.first_shared_at end
    returning t.id, t.state into v_story, v_state;
    continue when v_state = 'removed';
    insert into public.story_sharers (story_id, sharer, shared_at, title, title_key, description)
    values (v_story, r.sharer, r.shared_at, r.title, r.title_key, r.description)
    on conflict (story_id, sharer) do nothing;
    if found and r.cid is not null then
      insert into public.story_pictures as p (story_id, cid, first_at)
      values (v_story, r.cid, r.shared_at)
      on conflict (story_id, cid) do update set
        people = p.people + 1, first_at = least(p.first_at, excluded.first_at);
    end if;
  end loop;
end;
$$;

-- Counts the people of every story whose marks are all still kept, and agrees its headline. An
-- account that shares over 30 of an outlet's stories in a day counts for none of them.
create function public.settle_shares()
returns void
language sql
volatile
security invoker
set search_path = ''
as $$
  with marks as (
    select m.story_id, m.title, m.title_key, m.description, m.shared_at,
      count(*) over (partition by s.source_id, m.sharer, (m.shared_at at time zone 'UTC')::date) as that_day
    from public.story_sharers m
    join public.shared_stories s on s.id = m.story_id
  ),
  counted as (
    select k.* from marks k where k.that_day <= 30
  ),
  people as (
    select c.story_id, count(*)::integer as people from counted c group by c.story_id
  ),
  agreed as (
    select distinct on (c.story_id) c.story_id, c.title_key
    from counted c
    group by c.story_id, c.title_key
    having count(*) >= 2
    order by c.story_id, count(*) desc, min(c.shared_at), c.title_key
  ),
  worded as (
    select distinct on (c.story_id) c.story_id, c.title
    from counted c join agreed a using (story_id, title_key)
    group by c.story_id, c.title
    order by c.story_id, count(*) desc, min(c.shared_at), c.title
  ),
  summed as (
    select distinct on (c.story_id) c.story_id, c.description
    from counted c join agreed a using (story_id, title_key)
    where c.description <> ''
    order by c.story_id, c.shared_at
  )
  update public.shared_stories s set
    people = coalesce(p.people, 0), title = w.title, description = d.description
  from public.shared_stories t
  left join people p on p.story_id = t.id
  left join worded w on w.story_id = t.id
  left join summed d on d.story_id = t.id
  where s.id = t.id and t.first_shared_at > now() - interval '7 days' and t.state <> 'removed'
    and (s.people, s.title, s.description) is distinct from (coalesce(p.people, 0), w.title, d.description);
$$;

-- True when the outlet's own accounts posted the story, or it is an item for another reason.
create function public.posted_by_outlet(p_source_id uuid, p_url text)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.items i
    where i.platform = 'news' and i.source_id = p_source_id and i.external_id = p_url
      and (exists (select 1 from public.item_posts p where p.item_id = i.id)
        or not exists (select 1 from public.item_routes o where o.item_id = i.id and o.route = 'shares'))
  );
$$;

-- Stories to add now, and added ones that still have no picture. Pictures most common first.
create function public.ready_stories()
returns table (story_id uuid, source_id uuid, url text, cids text[])
language plpgsql
volatile
security invoker
set search_path = ''
as $$
begin
  perform public.settle_shares();
  return query
  select t.id, t.source_id, t.url::text,
    array(select p.cid from public.story_pictures p where p.story_id = t.id
          order by p.people desc, p.first_at, p.cid)
  from public.shared_stories t
  join public.source_settings st on st.source_id = t.source_id
  join public.sources s on s.id = t.source_id and s.active
  left join public.items i on i.id = t.item_id
  where (t.state = 'counting' and t.people >= st.share_minimum and t.title is not null
      and t.story_date >= (now() at time zone 'UTC')::date - 2
      and t.story_date >= (t.first_shared_at at time zone 'UTC')::date - 2
      and not exists (select 1 from public.items x
        where x.platform = 'news' and x.source_id = t.source_id and x.external_id = t.url))
    or (t.state = 'added' and i.id is not null and i.image_url is null
      and not exists (select 1 from public.item_posts p where p.item_id = i.id))
  order by t.first_shared_at, t.url;
end;
$$;

-- Adds stories at the time of their first share, or gives an added one its picture.
create function public.add_shared_stories(rows jsonb)
returns table (story_id uuid, item_created boolean)
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  r record;
  t public.shared_stories;
  v_item uuid;
begin
  for r in
    select x.* from jsonb_to_recordset(coalesce(rows, '[]'::jsonb)) as x(story_id uuid, image_url text)
  loop
    select s.* into t from public.shared_stories s
    join public.sources o on o.id = s.source_id and o.active
    where s.id = r.story_id
    for update of s;
    continue when not found or t.state = 'removed' or t.title is null;
    story_id := t.id;
    item_created := false;
    if t.state = 'added' then
      update public.items i set image_url = r.image_url
      where i.id = t.item_id and i.image_url is null and r.image_url is not null
        and not exists (select 1 from public.item_posts p where p.item_id = i.id);
    else
      v_item := null;
      insert into public.items as i (
        platform, external_id, url, title, description, image_url, source_id, first_seen_at, feed_time)
      values (
        'news', t.url, t.url, t.title, t.description, r.image_url, t.source_id, now(),
        least(t.first_shared_at, now()))
      on conflict (source_id, external_id) where platform = 'news' do nothing
      returning i.id into v_item;
      if v_item is not null then
        insert into public.item_routes (item_id, route) values (v_item, 'shares');
        update public.shared_stories s set state = 'added', item_id = v_item, added_at = now()
        where s.id = t.id;
        item_created := true;
      end if;
    end if;
    return next;
  end loop;
end;
$$;

-- Runs at the end of every pass, whatever happened in it: nothing about a person is kept over
-- 7 days, also after an outlet is paused.
create function public.prune_shares()
returns void
language sql
volatile
security invoker
set search_path = ''
as $$
  delete from public.story_sharers where shared_at < now() - interval '7 days';
  delete from public.story_pictures p using public.shared_stories s
  where s.id = p.story_id and s.first_shared_at < now() - interval '7 days';
  delete from public.shared_stories
  where state = 'counting' and first_shared_at < now() - interval '14 days';
  delete from public.source_link_counts where day < (now() at time zone 'UTC')::date - 30;
  delete from public.shared_reads where started_at < now() - interval '30 days';
$$;

revoke all on function public.count_source_links(jsonb), public.record_shares(jsonb),
  public.settle_shares(), public.posted_by_outlet(uuid, text), public.ready_stories(),
  public.add_shared_stories(jsonb), public.prune_shares() from public, anon, authenticated;
grant execute on function public.count_source_links(jsonb), public.record_shares(jsonb),
  public.settle_shares(), public.posted_by_outlet(uuid, text), public.ready_stories(),
  public.add_shared_stories(jsonb), public.prune_shares() to service_role;

-- Admin -------------------------------------------------------------------------------------

-- Refuses a caller who isn't an administrator, and an outlet that is gone.
create function public.require_admin_source(p_source_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  if not exists (select 1 from public.sources s where s.id = p_source_id) then
    raise exception 'that outlet is no longer listed' using errcode = 'P0002';
  end if;
end;
$$;

-- The host and section of a pasted address.
create function public.parse_address(p_address text, out host text, out section text)
language plpgsql
immutable
set search_path = ''
as $$
begin
  host := public.bare_domain(p_address);
  section := rtrim(coalesce(substring(
    regexp_replace(lower(trim(coalesce(p_address, ''))), '^[a-z][a-z0-9+.-]*://', '')
    from '^[^/?#]*(/[^?#]*)'), ''), '/');
  if length(host) > 253 or host !~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$' or length(section) > 300
    or section !~ '^(/[^/\s?#]+)*$' then
    raise exception 'enter a web address, like example.com or example.com/sports' using errcode = '22023';
  end if;
end;
$$;

create function public.admin_source_domains(p_source_id uuid)
returns table (id uuid, host text, section text, belongs boolean, added_by text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin_source(p_source_id);
  return query
  select d.id, d.host::text, d.section::text, d.belongs, d.added_by::text
  from public.source_domains d
  where d.source_id = p_source_id
  order by (d.added_by <> 'main'), d.belongs desc, d.host, d.section;
end;
$$;

create function public.admin_add_domain(
  p_source_id uuid, p_address text, p_belongs boolean default true, p_suggested boolean default false
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  a record;
  v_owner text;
  v_id uuid;
begin
  perform public.require_admin_source(p_source_id);
  select * into a from public.parse_address(p_address);
  if exists (select 1 from public.source_domains d
             where d.source_id = p_source_id and d.host = a.host and d.section = a.section) then
    raise exception '% is already in this list', a.host || a.section using errcode = '23505';
  end if;
  if p_belongs then
    select s.name into v_owner
    from public.source_domains d join public.sources s on s.id = d.source_id
    where d.host = a.host and d.section = a.section and d.belongs;
    if v_owner is not null then
      raise exception '% already belongs to %', a.host || a.section, v_owner using errcode = '23505';
    end if;
  end if;
  insert into public.source_domains (source_id, host, section, belongs, added_by)
  values (p_source_id, a.host, a.section, p_belongs, case when p_suggested then 'suggestion' else 'admin' end)
  returning id into v_id;
  delete from public.ignored_domains i
  where i.source_id = p_source_id and i.host = a.host and i.section = a.section;
  if p_belongs then  -- the past week's skipped posts may be stories now
    update public.source_accounts set reread_requested_at = now() where source_id = p_source_id;
  end if;
  return v_id;
end;
$$;

create function public.admin_remove_domain(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  if exists (select 1 from public.source_domains d where d.id = p_id and d.added_by = 'main') then
    raise exception 'change the main domain in Edit outlet' using errcode = '22023';
  end if;
  -- An address an administrator took out is not suggested or added by itself again.
  insert into public.ignored_domains (source_id, host, section)
  select d.source_id, d.host, d.section from public.source_domains d where d.id = p_id and d.belongs
  on conflict do nothing;
  delete from public.source_domains where id = p_id;
  if not found then
    raise exception 'that domain is no longer in the list' using errcode = 'P0002';
  end if;
end;
$$;

create function public.admin_set_keep_other_sites(p_source_id uuid, p_on boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.require_admin_source(p_source_id);
  update public.source_settings set keep_other_sites = p_on, updated_at = now()
  where source_id = p_source_id;
  if p_on then
    update public.source_accounts set reread_requested_at = now() where source_id = p_source_id;
  end if;
end;
$$;

-- Addresses in at least 3 of an outlet's posts and 5% of its link posts over 30 days that no
-- outlet's rule covers. When all links to a site share one section, only that section. A section
-- of another outlet's site is suggested only when most of the link posts go there.
create function public.domain_suggestions(p_source_id uuid)
returns table (host text, section text, posts bigint, links bigint)
language sql
stable
security definer
set search_path = ''
as $$
  with counts as (
    select c.host, c.section::text as section, sum(c.posts) as posts
    from public.source_link_counts c
    where c.source_id = p_source_id and c.day > (now() at time zone 'UTC')::date - 30
    group by c.host, c.section
  ),
  open_places as (
    select c.host, c.section, c.posts,
      exists (select 1 from public.source_domains d
              where (c.host = d.host or c.host like '%.' || d.host) and d.section = '') as shared_site
    from counts c
    where c.host <> ''
      and not exists (
        select 1 from public.source_domains d
        where (c.host = d.host or c.host like '%.' || d.host)
          and (d.source_id = p_source_id and d.section = ''
            or d.section <> '' and (c.section = d.section or c.section like d.section || '/%')))
      and not exists (select 1 from public.short_link_services k where k.host = c.host)
  ),
  sites as (
    select o.host, o.shared_site,
      case when count(*) = 1 then min(o.section) else '' end as section,
      sum(o.posts)::bigint as posts
    from open_places o
    group by o.host, o.shared_site, case when o.shared_site then o.section end
  )
  select w.host, w.section, w.posts, a.links
  from sites w cross join (select sum(c.posts)::bigint as links from counts c) a
  where w.posts >= 3
    and case when w.shared_site then w.section <> '' and w.posts * 2 > a.links
      else w.posts * 20 >= a.links end
    and not exists (
      select 1 from public.ignored_domains i
      where i.source_id = p_source_id and i.host = w.host and i.section in ('', w.section))
  order by w.posts desc, w.host;
$$;
revoke all on function public.domain_suggestions(uuid) from public, anon, authenticated;

-- Adds the suggested sites that are clearly an outlet's own: in at least 5 posts and a fifth of its
-- link posts. The rest wait for an administrator: another outlet's site, a site two outlets link
-- to, a common platform, and anything for an outlet that keeps links to other sites. On a
-- publishing platform an outlet's own name counts as its own site, like propublica.substack.com.
create function public.add_clear_domains(p_platforms text[], p_publishing text[])
returns table (outlet text, address text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  r record;
begin
  for r in
    with found as (
      select s.id, s.slug, s.name, s.domain, g.host, g.section, g.posts, g.links,
        count(*) over (partition by g.host) as outlets
      from public.sources s
      join public.source_settings o on o.source_id = s.id and not o.keep_other_sites
      cross join lateral public.domain_suggestions(s.id) g
      where s.active
        and not exists (select 1 from public.source_accounts a
                        where a.source_id = s.id and a.active and a.links_counted_at is null)
    )
    select f.id, f.slug, f.host, f.section
    from found f
    where f.posts >= 5 and f.posts * 5 >= f.links and f.outlets = 1
      and not exists (select 1 from public.source_domains d
                      where (f.host = d.host or f.host like '%.' || d.host) and d.section = '')
      and (not exists (select 1 from unnest(p_platforms) p where f.host = p or f.host like '%.' || p)
        or exists (
          select 1 from unnest(p_publishing) p
          where f.host like '%.' || p
            and replace(left(f.host, -length(p) - 1), '-', '') in (
              replace(f.slug, '-', ''), split_part(public.bare_domain(f.domain), '.', 1),
              regexp_replace(lower(f.name), '[^a-z0-9]', '', 'g'),
              regexp_replace(regexp_replace(lower(f.name), '^the ', ''), '[^a-z0-9]', '', 'g'))))
  loop
    insert into public.source_domains (source_id, host, section, added_by)
    values (r.id, r.host, r.section, 'automatic') on conflict do nothing;
    if found then  -- the past week's skipped posts are stories now
      update public.source_accounts set reread_requested_at = now() where source_id = r.id;
      outlet := r.slug;
      address := r.host || r.section;
      return next;
    end if;
  end loop;
end;
$$;
revoke all on function public.add_clear_domains(text[], text[]) from public, anon, authenticated;
grant execute on function public.add_clear_domains(text[], text[]) to service_role;

create function public.admin_domain_suggestions(p_source_id uuid)
returns table (host text, section text, posts bigint, links bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin_source(p_source_id);
  return query select g.host, g.section, g.posts, g.links from public.domain_suggestions(p_source_id) g;
end;
$$;

create function public.admin_ignore_domain(p_source_id uuid, p_address text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  a record;
begin
  perform public.require_admin_source(p_source_id);
  select * into a from public.parse_address(p_address);
  insert into public.ignored_domains (source_id, host, section)
  values (p_source_id, a.host, a.section) on conflict do nothing;
end;
$$;

create function public.admin_set_share_minimum(p_source_id uuid, p_minimum integer)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.require_admin_source(p_source_id);
  if p_minimum is null or p_minimum not in (2, 3, 4, 5, 10) then
    raise exception 'choose 2, 3, 4, 5 or 10 people' using errcode = '22023';
  end if;
  update public.source_settings set share_minimum = p_minimum, updated_at = now()
  where source_id = p_source_id;
end;
$$;

-- Stories a day at each share minimum over the past 7 days, or since the outlet's first reading. Only
-- stories with an agreed headline that the outlet didn't post itself.
create function public.admin_shared_counts(p_source_id uuid)
returns table (minimum integer, stories bigint, per_day numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_days numeric;
begin
  perform public.require_admin_source(p_source_id);
  select least(7, greatest(1, extract(epoch from now() - greatest(s.created_at,
    (select min(r.started_at) from public.shared_reads r where r.ok))) / 86400))
  into v_days from public.sources s where s.id = p_source_id;
  return query
  with found as (
    select t.people from public.shared_stories t
    where t.source_id = p_source_id and t.title is not null
      and t.first_shared_at > now() - interval '7 days'
      and not public.posted_by_outlet(t.source_id, t.url)
  )
  select m.minimum, count(f.people), round(count(f.people) / v_days, 1)
  from unnest(array[2, 3, 4, 5, 10]) as m(minimum)
  left join found f on f.people >= m.minimum
  group by m.minimum
  order by m.minimum;
end;
$$;

-- The stories people's shares added, newest first.
create function public.admin_shared_stories(p_source_id uuid)
returns table (id uuid, title text, url text, people integer, first_shared_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin_source(p_source_id);
  return query
  select t.id, i.title, t.url::text, t.people, t.first_shared_at
  from public.shared_stories t
  join public.items i on i.id = t.item_id
  where t.source_id = p_source_id and t.state = 'added'
  order by t.first_shared_at desc, t.url
  limit 200;
end;
$$;

-- Deletes the story for every reader. People's shares never bring it back.
create function public.admin_remove_shared_story(p_story_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_item uuid;
begin
  perform public.require_admin();
  select t.item_id into v_item from public.shared_stories t
  where t.id = p_story_id and t.state = 'added' for update;
  if v_item is null then
    raise exception 'that story is no longer in the list' using errcode = 'P0002';
  end if;
  update public.shared_stories set state = 'removed', removed_at = now(), item_id = null
  where id = p_story_id;
  delete from public.items where id = v_item;
  delete from public.story_sharers where story_id = p_story_id;
  delete from public.story_pictures where story_id = p_story_id;
end;
$$;

-- Since when shared links have been read for any outlet, and when that last worked.
create function public.admin_shared_reading()
returns table (needed_since timestamptz, last_ok_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  select
    (select min(r.started_at) from public.shared_reads r
     where exists (select 1 from public.sources s where s.active)),
    (select max(r.finished_at) from public.shared_reads r where r.ok);
end;
$$;

create function public.admin_run_shares(p_run uuid)
returns table (
  ok boolean, posts_read integer, links_matched integer, stories_added integer,
  gap_from timestamptz, gap_to timestamptz, latency_ms integer, error_message text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  select r.ok, r.posts_read, r.links_matched, r.stories_added, r.gap_from, r.gap_to,
    (extract(epoch from r.finished_at - r.started_at) * 1000)::integer, r.error_message
  from public.shared_reads r where r.worker_run_id = p_run;
end;
$$;

-- As in spec 123, with the registry settings and how many domains are suggested.
drop function public.admin_sources();
create function public.admin_sources()
returns table (
  id uuid, slug text, name text, homepage_url text, domain text, paywalled boolean, active boolean,
  created_at timestamptz, item_count bigint, account_count bigint, active_account_count bigint,
  short_links text[], keep_other_sites boolean, share_minimum integer, suggestion_count bigint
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
      where o.source_id = s.id and o.state = 'confirmed' order by o.host),
    st.keep_other_sites, st.share_minimum::integer,
    (select count(*) from public.domain_suggestions(s.id))
  from public.sources s
  join public.source_settings st on st.source_id = s.id
  order by s.name;
end;
$$;

revoke all on function public.require_admin_source(uuid), public.parse_address(text) from public, anon, authenticated;
revoke all on function public.admin_source_domains(uuid),
  public.admin_add_domain(uuid, text, boolean, boolean), public.admin_remove_domain(uuid),
  public.admin_set_keep_other_sites(uuid, boolean), public.admin_domain_suggestions(uuid),
  public.admin_ignore_domain(uuid, text), public.admin_set_share_minimum(uuid, integer),
  public.admin_shared_counts(uuid), public.admin_shared_stories(uuid),
  public.admin_remove_shared_story(uuid), public.admin_shared_reading(),
  public.admin_run_shares(uuid), public.admin_sources() from public, anon;
grant execute on function public.admin_source_domains(uuid),
  public.admin_add_domain(uuid, text, boolean, boolean), public.admin_remove_domain(uuid),
  public.admin_set_keep_other_sites(uuid, boolean), public.admin_domain_suggestions(uuid),
  public.admin_ignore_domain(uuid, text), public.admin_set_share_minimum(uuid, integer),
  public.admin_shared_counts(uuid), public.admin_shared_stories(uuid),
  public.admin_remove_shared_story(uuid), public.admin_shared_reading(),
  public.admin_run_shares(uuid), public.admin_sources() to authenticated;
