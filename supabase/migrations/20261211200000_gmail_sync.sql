-- Spec 040: Gmail label and read-state sync.
-- The app records what each reader's Gmail should look like in gmail_sync_changes (one row per
-- reader and newsletter, latest wish wins); the Gmail worker pushes those rows to Gmail and
-- applies read changes made in Gmail through gmail_apply_read_states. Sync is on for a reader
-- once they grant gmail.modify (gmail_accounts.sync_enabled_at).

alter table public.gmail_accounts
  add column sync_enabled_at timestamptz,
  add column label_id text check (length(label_id) between 1 and 200);

create table public.gmail_sync_changes (
  owner_id uuid not null references auth.users (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  message_id text not null check (length(message_id) between 1 and 2000),
  add_label boolean not null default false,
  want_read boolean,
  queued_at timestamptz not null default now(),
  attempts smallint not null default 0 check (attempts between 0 and 5),
  primary key (owner_id, item_id),
  check (add_label or want_read is not null)
);
create index gmail_sync_changes_owner_queued_idx on public.gmail_sync_changes (owner_id, queued_at);

-- Worker-only table: no policies, and readers have no grants (service_role bypasses RLS).
alter table public.gmail_sync_changes enable row level security;
revoke all on table public.gmail_sync_changes from public, anon, authenticated;

-- A stored newsletter from a reader with sync on gets the label (its Gmail read state is left as it arrived).
create function public.items_gmail_sync() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.platform = 'newsletter' and new.owner_id is not null and exists (
    select 1 from public.gmail_accounts g where g.owner_id = new.owner_id and g.sync_enabled_at is not null
  ) then
    insert into public.gmail_sync_changes (owner_id, item_id, message_id, add_label)
    values (new.owner_id, new.id, new.external_id, true)
    on conflict (owner_id, item_id) do update set add_label = true;
  end if;
  return null;
end;
$$;
revoke execute on function public.items_gmail_sync() from public, anon, authenticated;
create trigger items_gmail_sync after insert on public.items
  for each row execute function public.items_gmail_sync();

-- Reading or marking unread in the app queues the latest wish, unless the change came from Gmail
-- (the worker sets news_reader.gmail_origin) or the item is being deleted.
create function public.reader_item_state_gmail_sync() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record := case when tg_op = 'INSERT' then new else old end;
  msg text;
begin
  if coalesce(current_setting('news_reader.gmail_origin', true), '') = 'on' then
    return null;
  end if;
  select i.external_id into msg
  from public.items i
  join public.gmail_accounts g on g.owner_id = i.owner_id and g.sync_enabled_at is not null
  where i.id = r.item_id and i.platform = 'newsletter' and i.owner_id = r.owner_id;
  if msg is null then
    return null;
  end if;
  insert into public.gmail_sync_changes (owner_id, item_id, message_id, want_read)
  values (r.owner_id, r.item_id, msg, tg_op = 'INSERT')
  on conflict (owner_id, item_id) do update
    set want_read = excluded.want_read, queued_at = now(), attempts = 0;
  return null;
end;
$$;
revoke execute on function public.reader_item_state_gmail_sync() from public, anon, authenticated;
create trigger reader_item_state_gmail_sync after insert or delete on public.reader_item_state
  for each row execute function public.reader_item_state_gmail_sync();

-- connect_gmail now also turns sync on or off from the granted scopes, and queues the one-time
-- catch-up of stored newsletters the first time sync is turned on.
create or replace function public.connect_gmail(token text, gmail_email text, token_scopes text[] default '{}')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  can_modify boolean := token_scopes && array[
    'https://www.googleapis.com/auth/gmail.modify', 'gmail.modify', 'https://mail.google.com/'
  ]::text[];
  was_enabled timestamptz;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  perform public.save_google_refresh_token(token, token_scopes);
  select g.sync_enabled_at into was_enabled from public.gmail_accounts g where g.owner_id = uid;
  insert into public.gmail_accounts (owner_id, email) values (uid, gmail_email)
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

revoke execute on function public.connect_gmail(text, text, text[]) from public, anon;
grant execute on function public.connect_gmail(text, text, text[]) to authenticated;

-- The worker applies read changes made in Gmail. A message with a pending app change is skipped
-- (the app's change wins), and nothing applied here is queued back to Gmail.
create function public.gmail_apply_read_states(p_owner uuid, p_read text[], p_unread text[])
returns table (read integer, unread integer, skipped integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  n_read integer := 0;
  n_unread integer := 0;
  total integer;
begin
  perform set_config('news_reader.gmail_origin', 'on', true);
  delete from public.reader_item_state s
  using public.items i
  where s.owner_id = p_owner and s.item_id = i.id
    and i.owner_id = p_owner and i.platform = 'newsletter'
    and i.external_id = any (coalesce(p_unread, '{}'))
    and not exists (select 1 from public.gmail_sync_changes c where c.owner_id = p_owner and c.item_id = i.id);
  get diagnostics n_unread = row_count;
  insert into public.reader_item_state (owner_id, item_id)
  select p_owner, i.id
  from public.items i
  where i.owner_id = p_owner and i.platform = 'newsletter'
    and i.external_id = any (coalesce(p_read, '{}'))
    and not (i.external_id = any (coalesce(p_unread, '{}')))
    and not exists (select 1 from public.gmail_sync_changes c where c.owner_id = p_owner and c.item_id = i.id)
  on conflict (owner_id, item_id) do nothing;
  get diagnostics n_read = row_count;
  perform set_config('news_reader.gmail_origin', 'off', true);
  select count(distinct x)::integer into total
  from unnest(coalesce(p_read, '{}') || coalesce(p_unread, '{}')) as x;
  return query select n_read, n_unread, greatest(total - n_read - n_unread, 0);
end;
$$;
revoke execute on function public.gmail_apply_read_states(uuid, text[], text[]) from public, anon, authenticated;
grant execute on function public.gmail_apply_read_states(uuid, text[], text[]) to service_role;
