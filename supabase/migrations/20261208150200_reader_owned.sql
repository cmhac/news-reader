-- Data contract: reader-owned tables. Row-level security limits each to its owner.

create table public.reader_sources (
  owner_id uuid not null references auth.users (id) on delete cascade,
  source_id uuid not null references public.sources (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, source_id)
);
create index reader_sources_source_idx on public.reader_sources (source_id);

create table public.reader_item_state (
  owner_id uuid not null references auth.users (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (owner_id, item_id)
);
create index reader_item_state_item_idx on public.reader_item_state (item_id);

create table public.reader_settings (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  theme public.theme not null default 'system',
  updated_at timestamptz not null default now()
);
create trigger reader_settings_touch before update on public.reader_settings
  for each row execute function public.touch_updated_at();

create table public.google_tokens (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  vault_secret_id uuid not null,
  scopes text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger google_tokens_touch before update on public.google_tokens
  for each row execute function public.touch_updated_at();

create table public.gmail_accounts (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 320),
  history_id text,
  watch_expires_at timestamptz,
  connected_at timestamptz not null default now(),
  last_sync_at timestamptz
);

create table public.bluesky_accounts (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  handle text not null check (length(handle) between 1 and 253),
  did public.did not null,
  last_follow_sync_at timestamptz
);

create table public.bluesky_follows (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  did public.did not null,
  handle text not null check (length(handle) between 1 and 253),
  display_name text check (length(display_name) <= 200),
  avatar_url public.http_url,
  selected boolean not null default false,
  next_poll_at timestamptz,
  last_post_at timestamptz,
  last_polled_at timestamptz,
  consecutive_failures integer not null default 0 check (consecutive_failures >= 0),
  unique (owner_id, did)
);
create index bluesky_follows_due_idx on public.bluesky_follows (next_poll_at) where selected;
create index bluesky_follows_did_idx on public.bluesky_follows (did) where selected;

alter table public.reader_sources enable row level security;
alter table public.reader_item_state enable row level security;
alter table public.reader_settings enable row level security;
alter table public.google_tokens enable row level security;
alter table public.gmail_accounts enable row level security;
alter table public.bluesky_accounts enable row level security;
alter table public.bluesky_follows enable row level security;

revoke all on table public.reader_sources, public.reader_item_state, public.reader_settings,
  public.google_tokens, public.gmail_accounts, public.bluesky_accounts, public.bluesky_follows
  from anon, authenticated;

grant select, insert, delete on public.reader_sources to authenticated;
grant select, insert, delete on public.reader_item_state to authenticated;
grant select, insert, update (theme) on public.reader_settings to authenticated;
-- Metadata only: the refresh token lives in Vault and is never selectable.
grant select (owner_id, scopes, created_at, updated_at) on public.google_tokens to authenticated;
grant select on public.gmail_accounts to authenticated;
grant select, insert, update, delete on public.bluesky_accounts to authenticated;
grant select on public.bluesky_follows to authenticated;
grant update (selected) on public.bluesky_follows to authenticated;

create policy reader_sources_select on public.reader_sources for select to authenticated
  using (owner_id = (select auth.uid()));
create policy reader_sources_insert on public.reader_sources for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy reader_sources_delete on public.reader_sources for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy reader_item_state_select on public.reader_item_state for select to authenticated
  using (owner_id = (select auth.uid()));
create policy reader_item_state_insert on public.reader_item_state for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy reader_item_state_delete on public.reader_item_state for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy reader_settings_select on public.reader_settings for select to authenticated
  using (owner_id = (select auth.uid()));
create policy reader_settings_insert on public.reader_settings for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy reader_settings_update on public.reader_settings for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy google_tokens_select on public.google_tokens for select to authenticated
  using (owner_id = (select auth.uid()));
create policy gmail_accounts_select on public.gmail_accounts for select to authenticated
  using (owner_id = (select auth.uid()));

create policy bluesky_accounts_select on public.bluesky_accounts for select to authenticated
  using (owner_id = (select auth.uid()));
create policy bluesky_accounts_insert on public.bluesky_accounts for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy bluesky_accounts_update on public.bluesky_accounts for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy bluesky_accounts_delete on public.bluesky_accounts for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy bluesky_follows_select on public.bluesky_follows for select to authenticated
  using (owner_id = (select auth.uid()));
create policy bluesky_follows_update on public.bluesky_follows for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- One read policy for items (several permissive policies cost a check each):
-- news is shared; a newsletter is its owner's; a Bluesky post is visible to readers who selected
-- the followed account that produced it.
create policy items_read on public.items
  for select to authenticated using (
    platform = 'news'
    or (platform = 'newsletter' and owner_id = (select auth.uid()))
    or (platform = 'bluesky' and exists (
      select 1 from public.bluesky_follows f
      where f.owner_id = (select auth.uid()) and f.selected and f.did = items.via_did
    ))
  );
