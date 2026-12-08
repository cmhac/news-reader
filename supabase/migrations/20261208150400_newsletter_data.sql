-- Data contract: stored newsletter mail (the reader's own), its images, and cleanup of both.

create table public.newsletter_bodies (
  item_id uuid primary key references public.items (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  html text not null,
  size_bytes integer not null check (size_bytes >= 0),
  created_at timestamptz not null default now()
);
create index newsletter_bodies_owner_idx on public.newsletter_bodies (owner_id);

create table public.newsletter_images (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  storage_path text not null unique,
  content_id text,
  content_type text not null check (length(content_type) <= 200),
  size_bytes integer not null check (size_bytes >= 0)
);
create index newsletter_images_item_idx on public.newsletter_images (item_id);
create index newsletter_images_owner_idx on public.newsletter_images (owner_id);

-- Deleting storage objects from SQL may be blocked, so removed images are queued and the worker drains it.
create table public.storage_cleanup (
  id uuid primary key default gen_random_uuid(),
  bucket text not null,
  path text not null,
  created_at timestamptz not null default now(),
  done_at timestamptz
);
create index storage_cleanup_pending_idx on public.storage_cleanup (created_at) where done_at is null;

create function public.newsletter_images_after_delete() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.storage_cleanup (bucket, path) values ('newsletter-images', old.storage_path);
  return null;
end;
$$;
create trigger newsletter_images_after_delete after delete on public.newsletter_images
  for each row execute function public.newsletter_images_after_delete();
revoke execute on function public.newsletter_images_after_delete() from public, anon, authenticated;

alter table public.newsletter_bodies enable row level security;
alter table public.newsletter_images enable row level security;
alter table public.storage_cleanup enable row level security;
revoke all on table public.newsletter_bodies, public.newsletter_images, public.storage_cleanup from anon, authenticated;
grant select on public.newsletter_bodies, public.newsletter_images to authenticated;

create policy newsletter_bodies_select on public.newsletter_bodies for select to authenticated
  using (owner_id = (select auth.uid()));
create policy newsletter_images_select on public.newsletter_images for select to authenticated
  using (owner_id = (select auth.uid()));

-- Private bucket for newsletter images; paths start with the owner's id.
insert into storage.buckets (id, name, public) values ('newsletter-images', 'newsletter-images', false)
  on conflict (id) do nothing;
create policy newsletter_images_read on storage.objects for select to authenticated
  using (bucket_id = 'newsletter-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Disconnecting Gmail removes everything it produced for the caller.
create function public.disconnect_gmail() returns void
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
  delete from public.items where owner_id = uid and platform = 'newsletter';
  delete from public.newsletter_senders where owner_id = uid;
  delete from public.gmail_accounts where owner_id = uid;
  delete from public.google_tokens where owner_id = uid;
end;
$$;
revoke execute on function public.disconnect_gmail() from public, anon;
grant execute on function public.disconnect_gmail() to authenticated;
