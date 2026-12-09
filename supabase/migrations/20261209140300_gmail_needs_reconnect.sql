-- Ingest contract update: since when a Gmail account needs the reader to reconnect.
-- The Gmail worker (service role) sets it when Google refuses the refresh token as revoked or
-- expired. Readers can only read it (no update grant on gmail_accounts). Saving a new token, which
-- is what reconnecting does, clears it.

alter table public.gmail_accounts add column needs_reconnect_since timestamptz;

create or replace function public.save_google_refresh_token(token text, token_scopes text[] default '{}')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  old_secret uuid;
  new_secret uuid;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if token is null or length(token) = 0 then
    raise exception 'token is empty' using errcode = '22023';
  end if;
  select vault_secret_id into old_secret from public.google_tokens where owner_id = uid;
  new_secret := vault.create_secret(token, 'google_refresh_token:' || uid::text || ':' || gen_random_uuid()::text);
  insert into public.google_tokens (owner_id, vault_secret_id, scopes)
    values (uid, new_secret, coalesce(token_scopes, '{}'))
  on conflict (owner_id) do update
    set vault_secret_id = excluded.vault_secret_id, scopes = excluded.scopes;
  if old_secret is not null then
    delete from vault.secrets where id = old_secret;
  end if;
  update public.gmail_accounts set needs_reconnect_since = null where owner_id = uid;
end;
$$;
