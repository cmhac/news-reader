-- Spec 118: an optional setting that moves newsletters from approved senders out of the Gmail inbox.
-- A move is the "News reader" label plus leaving the inbox, applied by the Gmail worker from the
-- spec 040 queue. The wish is set only when a newsletter arrives or by the one-time clear-out after
-- a reader turns the setting on, never by reading in the app, so a newsletter the reader puts back
-- in the inbox stays there.

alter table public.gmail_accounts
  add column move_newsletters_since timestamptz,
  add column inbox_cleared_at timestamptz,
  add constraint gmail_accounts_cleared_while_moving
    check (inbox_cleared_at is null or move_newsletters_since is not null);

alter table public.gmail_sync_changes
  add column leave_inbox boolean not null default false,
  add constraint gmail_sync_changes_move_has_label check (add_label or not leave_inbox);

-- The reader's switch. Readers have no update grant on gmail_accounts, so this is the only way in.
create function public.set_move_newsletters(p_on boolean) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_on is not true then
    update public.gmail_accounts
    set move_newsletters_since = null, inbox_cleared_at = null
    where owner_id = uid;
    update public.gmail_sync_changes set leave_inbox = false where owner_id = uid and leave_inbox;
    return;
  end if;
  update public.gmail_accounts
  set move_newsletters_since = coalesce(move_newsletters_since, now())
  where owner_id = uid and sync_enabled_at is not null;
  if not found then
    raise exception 'connect Gmail first';
  end if;
end;
$$;
revoke execute on function public.set_move_newsletters(boolean) from public, anon;
grant execute on function public.set_move_newsletters(boolean) to authenticated;

-- A grant that no longer allows changes turns the setting off, so it is off until chosen again.
create function public.gmail_accounts_stop_moving() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.sync_enabled_at is null and old.move_newsletters_since is not null then
    new.move_newsletters_since := null;
    new.inbox_cleared_at := null;
    update public.gmail_sync_changes set leave_inbox = false
    where owner_id = new.owner_id and leave_inbox;
  end if;
  return new;
end;
$$;
revoke execute on function public.gmail_accounts_stop_moving() from public, anon, authenticated;
create trigger gmail_accounts_stop_moving before update of sync_enabled_at on public.gmail_accounts
  for each row execute function public.gmail_accounts_stop_moving();

-- Spec 090's arrival rule, plus leaving the inbox while the setting is on.
create or replace function public.items_gmail_sync() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  moving boolean;
begin
  if new.platform <> 'newsletter' or new.owner_id is null then
    return null;
  end if;
  select g.move_newsletters_since is not null into moving
  from public.gmail_accounts g
  where g.owner_id = new.owner_id and g.sync_enabled_at is not null;
  if not found then
    return null;
  end if;
  insert into public.gmail_sync_changes (owner_id, item_id, message_id, add_label, want_read, leave_inbox)
  values (new.owner_id, new.id, new.external_id, true, true, moving)
  on conflict (owner_id, item_id) do update
    set add_label = true,
        want_read = coalesce(public.gmail_sync_changes.want_read, true),
        leave_inbox = excluded.leave_inbox;
  return null;
end;
$$;
revoke execute on function public.items_gmail_sync() from public, anon, authenticated;

-- The one-time clear-out: the worker passes the message ids it found in the inbox, and only stored
-- newsletters from senders the reader still approves are queued. p_since is the turn-on the worker
-- started from; if the reader has turned the setting off (or off and on) since, nothing happens.
create function public.gmail_queue_inbox_moves(p_owner uuid, p_since timestamptz, p_message_ids text[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  queued integer;
begin
  update public.gmail_accounts set inbox_cleared_at = now()
  where owner_id = p_owner and move_newsletters_since = p_since and sync_enabled_at is not null;
  if not found then
    return 0;
  end if;
  insert into public.gmail_sync_changes (owner_id, item_id, message_id, add_label, want_read, leave_inbox)
  select p_owner, i.id, i.external_id, true, true, true
  from public.items i
  join public.newsletter_senders s on s.id = i.sender_id and s.status = 'approved'
  where i.owner_id = p_owner and i.platform = 'newsletter'
    and i.external_id = any (coalesce(p_message_ids, '{}'))
  on conflict (owner_id, item_id) do update
    set add_label = true, want_read = true, leave_inbox = true, queued_at = now(), attempts = 0;
  get diagnostics queued = row_count;
  return queued;
end;
$$;
revoke execute on function public.gmail_queue_inbox_moves(uuid, timestamptz, text[]) from public, anon, authenticated;
grant execute on function public.gmail_queue_inbox_moves(uuid, timestamptz, text[]) to service_role;
