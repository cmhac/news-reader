-- Spec 089 fetch on approve. Schema: packages/contracts/schemas/approval-fetch.schema.json. Rules:
-- specs/089-fetch-on-approve/data-model.md and contracts/database.md.
--
-- When a reader approves a waiting sender, their app fetches that sender's last 30 days of mail from
-- Gmail at once and stores it through these functions, as the reader, for the reader only. The
-- background Gmail job's backfill stays the safety net. No read state is written (spec 086).

-- 1. One quick fetch per approval -------------------------------------------------------------

create table public.approval_fetches (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  sender_id uuid not null references public.newsletter_senders (id) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  state text not null default 'running' check (state in ('running', 'done', 'stopped', 'failed')),
  checked integer not null default 0 check (checked >= 0),
  stored integer not null default 0 check (stored >= 0),
  stop_reason text check (length(stop_reason) <= 200),
  check ((state = 'running') = (finished_at is null))
);
create index approval_fetches_owner_idx on public.approval_fetches (owner_id, started_at desc);
create index approval_fetches_sender_running_idx on public.approval_fetches (sender_id) where state = 'running';

comment on table public.approval_fetches is
  'Quick fetches of a newly approved sender''s mail, run by the reader''s app (spec 089). No email content.';

alter table public.approval_fetches enable row level security;
revoke all on table public.approval_fetches from anon, authenticated;
grant select on table public.approval_fetches to authenticated;
create policy approval_fetches_select on public.approval_fetches for select to authenticated
  using (owner_id = (select auth.uid()));

-- The caller's running fetch, still young enough to write (an older one counts as abandoned), with
-- its sender still approved. Raises a plain error otherwise; no mail content goes in an error.
create function public.approval_fetch_for_write(p_fetch uuid)
returns public.newsletter_senders
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  sender public.newsletter_senders;
begin
  select s.* into sender
  from public.approval_fetches f
  join public.newsletter_senders s on s.id = f.sender_id
  where f.id = p_fetch and f.owner_id = uid and f.state = 'running'
    and f.started_at > now() - interval '10 minutes';
  if not found then
    raise exception 'fetch-not-running' using errcode = '22023';
  end if;
  if sender.status <> 'approved' then
    raise exception 'sender-not-approved' using errcode = '22023';
  end if;
  -- FR-010a: only while the reader's Gmail is connected.
  if not exists (
    select 1 from public.gmail_accounts a where a.owner_id = uid and a.needs_reconnect_since is null
  ) then
    raise exception 'gmail-not-connected' using errcode = '22023';
  end if;
  return sender;
end;
$$;
revoke execute on function public.approval_fetch_for_write(uuid) from public, anon, authenticated;

create function public.start_approval_fetch(p_sender uuid) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  fetch_id uuid;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.newsletter_senders s where s.id = p_sender and s.owner_id = uid and s.status = 'approved'
  ) then
    raise exception 'sender-not-approved' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.gmail_accounts a where a.owner_id = uid and a.needs_reconnect_since is null
  ) then
    raise exception 'gmail-not-connected' using errcode = '22023';
  end if;
  update public.approval_fetches
  set state = 'stopped', stop_reason = 'replaced', finished_at = now()
  where sender_id = p_sender and owner_id = uid and state = 'running';
  insert into public.approval_fetches (owner_id, sender_id) values (uid, p_sender) returning id into fetch_id;
  return fetch_id;
end;
$$;

create function public.store_approval_letter(
  p_fetch uuid,
  p_external_id text,
  p_title text,
  p_description text,
  p_published_at timestamptz,
  p_sender_address text,
  p_html text,
  p_preview_version integer
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  sender public.newsletter_senders := public.approval_fetch_for_write(p_fetch);
  item_id uuid;
begin
  if p_external_id is null or length(p_external_id) not between 1 and 200 or p_external_id !~ '^[A-Za-z0-9]+$' then
    raise exception 'bad-message-id' using errcode = '22023';
  end if;
  if lower(coalesce(p_sender_address, '')) <> sender.address then
    raise exception 'not-this-sender' using errcode = '22023';
  end if;
  -- The worker's default GMAIL_MAX_HTML_BYTES; bigger letters arrive as the "too large" note.
  if p_html is null or octet_length(p_html) > 2 * 1024 * 1024 then
    raise exception 'body-too-large' using errcode = '22023';
  end if;
  insert into public.items (platform, external_id, url, title, description, published_at, owner_id, sender_id)
  values (
    'newsletter', p_external_id, 'https://mail.google.com/mail/u/0/#all/' || p_external_id,
    p_title, p_description, p_published_at, uid, sender.id
  )
  on conflict (owner_id, external_id) where platform = 'newsletter' do nothing
  returning id into item_id;
  if item_id is null then
    return null;
  end if;
  insert into public.newsletter_bodies (item_id, owner_id, html, size_bytes, preview_version)
  values (item_id, uid, p_html, octet_length(p_html), p_preview_version);
  update public.approval_fetches set stored = stored + 1 where id = p_fetch;
  return item_id;
end;
$$;

create function public.note_approval_image(
  p_fetch uuid,
  p_item uuid,
  p_number integer,
  p_content_type text,
  p_content_id text,
  p_size_bytes integer,
  p_width integer,
  p_height integer
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  sender public.newsletter_senders := public.approval_fetch_for_write(p_fetch);
  path text := uid::text || '/' || p_item::text || '/' || p_number::text;
  image_id uuid;
begin
  if not exists (select 1 from public.items i where i.id = p_item and i.owner_id = uid and i.sender_id = sender.id) then
    raise exception 'not-this-fetch' using errcode = '22023';
  end if;
  if p_number is null or p_number not between 1 and 1000
    or p_size_bytes is null or p_size_bytes not between 0 and 2 * 1024 * 1024 then
    raise exception 'bad-image' using errcode = '22023';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'newsletter-images' and o.name = path) then
    raise exception 'image-not-uploaded' using errcode = '22023';
  end if;
  insert into public.newsletter_images (item_id, owner_id, storage_path, content_id, content_type, size_bytes, width, height)
  values (
    p_item, uid, path, left(p_content_id, 500), left(coalesce(p_content_type, 'application/octet-stream'), 200),
    p_size_bytes, nullif(greatest(p_width, 0), 0), nullif(greatest(p_height, 0), 0)
  )
  returning id into image_id;
  return image_id;
end;
$$;

create function public.save_approval_featured(p_fetch uuid, p_item uuid, p_pictures jsonb) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  sender public.newsletter_senders := public.approval_fetch_for_write(p_fetch);
begin
  if not exists (select 1 from public.items i where i.id = p_item and i.owner_id = uid and i.sender_id = sender.id) then
    raise exception 'not-this-fetch' using errcode = '22023';
  end if;
  if jsonb_typeof(coalesce(p_pictures, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_pictures, '[]'::jsonb)) > 3 then
    raise exception 'bad-pictures' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(coalesce(p_pictures, '[]'::jsonb)) p
    where p ? 'image_id' and p ->> 'image_id' is not null and not exists (
      select 1 from public.newsletter_images ni where ni.id = (p ->> 'image_id')::uuid and ni.item_id = p_item
    )
  ) then
    raise exception 'bad-pictures' using errcode = '22023';
  end if;
  insert into public.newsletter_featured_images (item_id, owner_id, position, url, image_id, width, height)
  select p_item, uid, n::smallint, p.value ->> 'url', (p.value ->> 'image_id')::uuid,
    (p.value ->> 'width')::integer, (p.value ->> 'height')::integer
  from jsonb_array_elements(coalesce(p_pictures, '[]'::jsonb)) with ordinality as p(value, n)
  on conflict (item_id, position) do nothing;
  update public.newsletter_bodies set featured_checked_at = now() where item_id = p_item;
end;
$$;

create function public.finish_approval_fetch(p_fetch uuid, p_state text, p_checked integer, p_reason text) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_state not in ('done', 'stopped', 'failed')
    or (p_reason is not null and p_reason not in
      ('undone', 'rejected', 'signed-out', 'replaced', 'time', 'gmail-refused', 'token-refused', 'error')) then
    raise exception 'bad-finish' using errcode = '22023';
  end if;
  update public.approval_fetches
  set state = p_state, checked = greatest(coalesce(p_checked, 0), 0), stop_reason = p_reason, finished_at = now()
  where id = p_fetch and owner_id = (select auth.uid()) and state = 'running';
  if not found then
    raise exception 'fetch-not-running' using errcode = '22023';
  end if;
end;
$$;

revoke execute on function public.start_approval_fetch(uuid),
  public.store_approval_letter(uuid, text, text, text, timestamptz, text, text, integer),
  public.note_approval_image(uuid, uuid, integer, text, text, integer, integer, integer),
  public.save_approval_featured(uuid, uuid, jsonb),
  public.finish_approval_fetch(uuid, text, integer, text)
  from public, anon;
grant execute on function public.start_approval_fetch(uuid),
  public.store_approval_letter(uuid, text, text, text, timestamptz, text, text, integer),
  public.note_approval_image(uuid, uuid, integer, text, text, integer, integer, integer),
  public.save_approval_featured(uuid, uuid, jsonb),
  public.finish_approval_fetch(uuid, text, integer, text)
  to authenticated;

-- 2. Pictures attached to the email: the reader's app uploads them under its own folder ---------

create policy newsletter_images_insert_own on storage.objects for insert to authenticated
with check (
  bucket_id = 'newsletter-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.items i
    join public.newsletter_senders s on s.id = i.sender_id
    where i.id::text = (storage.foldername(name))[2]
      and i.owner_id = (select auth.uid())
      and s.status = 'approved'
  )
);

-- 3. Undo: mail leaves as soon as a sender stops being approved ------------------------------

-- Was: delete only on a change to rejected. Now also when an approval is undone (approved to
-- pending), and any quick fetch still running for the sender stops.
create or replace function public.newsletter_senders_after_update() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.status = 'rejected' and old.status is distinct from 'rejected')
    or (old.status = 'approved' and new.status is distinct from 'approved') then
    delete from public.items where sender_id = new.id;
    update public.approval_fetches
    set state = 'stopped', finished_at = now(),
      stop_reason = case when new.status = 'rejected' then 'rejected' else 'undone' end
    where sender_id = new.id and state = 'running';
  end if;
  return null;
end;
$$;
