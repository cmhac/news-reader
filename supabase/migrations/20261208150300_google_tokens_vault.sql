-- Data contract: the Google refresh token is stored encrypted in Vault; only these functions touch it.

create function public.save_google_refresh_token(token text, token_scopes text[] default '{}')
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
end;
$$;

create function public.get_google_refresh_token(owner uuid) returns text
language sql
security definer
set search_path = ''
stable
as $$
  select ds.decrypted_secret
  from public.google_tokens g
  join vault.decrypted_secrets ds on ds.id = g.vault_secret_id
  where g.owner_id = owner;
$$;

-- Removing the token row removes the Vault secret too.
create function public.google_tokens_after_delete() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from vault.secrets where id = old.vault_secret_id;
  return null;
end;
$$;
create trigger google_tokens_after_delete after delete on public.google_tokens
  for each row execute function public.google_tokens_after_delete();

revoke execute on function public.save_google_refresh_token(text, text[]) from public, anon;
grant execute on function public.save_google_refresh_token(text, text[]) to authenticated;
revoke execute on function public.get_google_refresh_token(uuid) from public, anon, authenticated;
revoke execute on function public.google_tokens_after_delete() from public, anon, authenticated;
