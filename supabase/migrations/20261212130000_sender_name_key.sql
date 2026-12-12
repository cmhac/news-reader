-- Spec 050: one newsletter sender per reader, address and sender name, so publishers that send
-- several newsletters from one address (NYT, Wirecutter and NYT Cooking from one address) get one
-- sender each, each with its own review decision. The name rule lives here only: name_key is the
-- display name with letter case ignored and spaces trimmed and collapsed ('' for no name).
-- Existing rows already have one sender per address, so they keep their ids and decisions.

alter table public.newsletter_senders
  add column name_key text not null
    generated always as (lower(regexp_replace(btrim(coalesce(display_name, '')), '\s+', ' ', 'g'))) stored;

alter table public.newsletter_senders
  drop constraint newsletter_senders_owner_id_address_key,
  add constraint newsletter_senders_owner_address_name_key unique (owner_id, address, name_key);

-- Finds or creates a reader's sender for one address and From name. Called by the Gmail worker
-- with the service role (contracts/note-newsletter-sender.md). Never changes an existing row.
create function public.note_newsletter_sender(
  p_owner_id uuid,
  p_address text,
  p_display_name text,
  p_detected_as text
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_name text := nullif(left(btrim(coalesce(p_display_name, '')), 200), '');
  v_row public.newsletter_senders;
  v_created boolean := false;
begin
  insert into public.newsletter_senders (owner_id, address, display_name, detected_as)
  values (p_owner_id, p_address, v_name, p_detected_as)
  on conflict on constraint newsletter_senders_owner_address_name_key do nothing
  returning * into v_row;
  if found then
    v_created := true;
  else
    select * into v_row from public.newsletter_senders
    where owner_id = p_owner_id
      and address = p_address
      and name_key = lower(regexp_replace(btrim(coalesce(v_name, '')), '\s+', ' ', 'g'));
  end if;
  return jsonb_build_object('sender', to_jsonb(v_row), 'created', v_created);
end;
$$;

revoke execute on function public.note_newsletter_sender(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.note_newsletter_sender(uuid, text, text, text) to service_role;
