-- Spec 060: which version of the Gmail worker's preview rules produced each newsletter's feed
-- preview (items.description). Null = made before spec 060; the worker recomputes those (and any
-- older version) from the stored body, a batch per reader per run. Readers' access is unchanged.
alter table public.newsletter_bodies
  add column preview_version smallint check (preview_version >= 1);

create index newsletter_bodies_preview_idx on public.newsletter_bodies (owner_id)
  where preview_version is null;
