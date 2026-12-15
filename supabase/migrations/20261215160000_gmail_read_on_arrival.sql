-- Spec 090 gmail-read-on-arrival. A newsletter stored for a reader with Gmail sync on is queued to
-- be marked read in Gmail as well as labelled, so readers do not have to review it in Gmail. In the
-- app it stays unread: only gmail_sync_changes is written, never reader_item_state. Items are only
-- stored for approved senders, so mail from pending or rejected senders is never touched. A later
-- read or unread in the app replaces want_read through the reader_item_state trigger (spec 040).

create or replace function public.items_gmail_sync() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.platform = 'newsletter' and new.owner_id is not null and exists (
    select 1 from public.gmail_accounts g where g.owner_id = new.owner_id and g.sync_enabled_at is not null
  ) then
    insert into public.gmail_sync_changes (owner_id, item_id, message_id, add_label, want_read)
    values (new.owner_id, new.id, new.external_id, true, true)
    on conflict (owner_id, item_id) do update
      set add_label = true, want_read = coalesce(public.gmail_sync_changes.want_read, true);
  end if;
  return null;
end;
$$;
revoke execute on function public.items_gmail_sync() from public, anon, authenticated;
