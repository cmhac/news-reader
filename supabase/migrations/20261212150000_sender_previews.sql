-- Spec 052: text-only previews of a waiting newsletter sender's newest emails, so the reader can
-- review examples before approving (constitution VIII, as amended to 3.3.0). Gmail message id,
-- subject, Gmail's short snippet and received time only; never a body, image or link. At most 5
-- per sender. Written by the Gmail worker with the service role; deleted the moment the sender
-- leaves "pending", and with the sender (Gmail disconnect, account deletion).

create table public.newsletter_previews (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  sender_id uuid not null references public.newsletter_senders (id) on delete cascade,
  message_id text not null check (char_length(message_id) between 1 and 64),
  subject text not null default '' check (char_length(subject) <= 300),
  snippet text not null default '' check (char_length(snippet) <= 200),
  received_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (sender_id, message_id)
);
create index newsletter_previews_sender_received on public.newsletter_previews (sender_id, received_at desc);
create index newsletter_previews_owner on public.newsletter_previews (owner_id);

alter table public.newsletter_previews enable row level security;
revoke all on public.newsletter_previews from anon, authenticated;
grant select on public.newsletter_previews to authenticated;
create policy newsletter_previews_select on public.newsletter_previews for select to authenticated
  using (owner_id = (select auth.uid()));

-- When the worker last filled a waiting sender's previews from the lookback window.
alter table public.newsletter_senders add column previews_filled_at timestamptz;

-- Saves one preview for a waiting sender and keeps its 5 newest (contracts/previews-table.md).
create function public.note_newsletter_preview(
  p_sender_id uuid,
  p_message_id text,
  p_subject text,
  p_snippet text,
  p_received_at timestamptz
) returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  select owner_id into v_owner from public.newsletter_senders
  where id = p_sender_id and status = 'pending'
  for update;
  if v_owner is null then
    return false;
  end if;
  insert into public.newsletter_previews (owner_id, sender_id, message_id, subject, snippet, received_at)
  values (v_owner, p_sender_id, p_message_id, left(coalesce(p_subject, ''), 300),
          left(coalesce(p_snippet, ''), 200), p_received_at)
  on conflict (sender_id, message_id) do nothing;
  delete from public.newsletter_previews
  where sender_id = p_sender_id
    and id not in (
      select id from public.newsletter_previews where sender_id = p_sender_id
      order by received_at desc, id limit 5
    );
  return exists (
    select 1 from public.newsletter_previews where sender_id = p_sender_id and message_id = p_message_id
  );
end;
$$;
revoke execute on function public.note_newsletter_preview(uuid, text, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.note_newsletter_preview(uuid, text, text, text, timestamptz) to service_role;

-- A decision deletes the previews; going back to waiting (Undo) asks the worker to fill again.
create function public.newsletter_senders_previews_on_status() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_when = 'BEFORE' then
    if new.status = 'pending' and old.status <> 'pending' then
      new.previews_filled_at := null;
    end if;
    return new;
  end if;
  if old.status = 'pending' and new.status <> 'pending' then
    delete from public.newsletter_previews where sender_id = new.id;
  end if;
  return null;
end;
$$;
revoke execute on function public.newsletter_senders_previews_on_status() from public, anon, authenticated;

create trigger newsletter_senders_previews_reset before update of status on public.newsletter_senders
  for each row execute function public.newsletter_senders_previews_on_status();
create trigger newsletter_senders_previews_delete after update of status on public.newsletter_senders
  for each row execute function public.newsletter_senders_previews_on_status();
