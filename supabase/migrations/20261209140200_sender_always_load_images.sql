-- Ingest contract update: the reader's "always load remote images from this sender" choice.
-- Off by default. The reader changes it with the same row policy as the sender's status.

alter table public.newsletter_senders
  add column always_load_remote_images boolean not null default false;

grant update (always_load_remote_images) on table public.newsletter_senders to authenticated;
