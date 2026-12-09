-- Ingest contract update: connect (or reconnect) Gmail in one transaction.
-- Called by the signed-in reader from the sign-in flow. Replaces the Vault token exactly like
-- save_google_refresh_token (which it calls), then upserts the caller's gmail_accounts row.
-- Parameter order differs from the request (gmail_email comes second) because a parameter with a
-- default cannot be followed by one without; PostgREST callers pass arguments by name.
-- Changing the mailbox address starts a fresh mailbox: sync position and watch are reset.

create function public.connect_gmail(token text, gmail_email text, token_scopes text[] default '{}')
returns void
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
  perform public.save_google_refresh_token(token, token_scopes);
  insert into public.gmail_accounts (owner_id, email) values (uid, gmail_email)
  on conflict (owner_id) do update
    set email = excluded.email,
        needs_reconnect_since = null,
        history_id = case when public.gmail_accounts.email is distinct from excluded.email then null else public.gmail_accounts.history_id end,
        watch_expires_at = case when public.gmail_accounts.email is distinct from excluded.email then null else public.gmail_accounts.watch_expires_at end,
        last_sync_at = case when public.gmail_accounts.email is distinct from excluded.email then null else public.gmail_accounts.last_sync_at end;
end;
$$;

revoke execute on function public.connect_gmail(text, text, text[]) from public, anon;
grant execute on function public.connect_gmail(text, text, text[]) to authenticated;
