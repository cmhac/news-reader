-- Spec 095: the newsletter sender model and "Add a newsletter" from Gmail search.
-- 1. Each sender records how it was found: today's rules, the model (with its version and score),
--    or the reader adding it from a Gmail search. Existing rows were all found by the rules.
-- 2. The worker and the app's first pass can record a model suggestion; neither ever changes an
--    existing sender (unchanged rule).
-- 3. add_newsletter_sender approves a sender the reader found in Gmail; undo_add_newsletter_sender
--    removes a sender the reader added by mistake, within 10 minutes, with anything fetched for it.
-- 4. A private bucket holds the model bundle. Only the service key reads it; nothing in the
--    repository is uploaded there (Chris uploads by hand, quickstart.md).

create domain public.sender_found_by as text
  check (value in ('rules', 'model', 'reader'));

alter table public.newsletter_senders
  add column found_by public.sender_found_by not null default 'rules',
  add column model_version text check (char_length(model_version) between 1 and 40),
  add column model_score real check (model_score >= 0 and model_score <= 1),
  add constraint newsletter_senders_model_fields check (
    (found_by = 'model') = (model_version is not null and model_score is not null)
    and (found_by = 'model' or (model_version is null and model_score is null))
  );

-- Finds or creates a reader's sender for one address and From name (spec 050), now recording how
-- a new sender was found. Called by the Gmail worker with the service role. Never changes an
-- existing row.
drop function public.note_newsletter_sender(uuid, text, text, text);
create function public.note_newsletter_sender(
  p_owner_id uuid,
  p_address text,
  p_display_name text,
  p_detected_as text,
  p_found_by text default 'rules',
  p_model_version text default null,
  p_model_score real default null
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_name text := nullif(left(btrim(coalesce(p_display_name, '')), 200), '');
  v_row public.newsletter_senders;
  v_created boolean := false;
begin
  insert into public.newsletter_senders (
    owner_id, address, display_name, detected_as, found_by, model_version, model_score
  )
  values (
    p_owner_id, p_address, v_name, p_detected_as, coalesce(p_found_by, 'rules'),
    p_model_version, p_model_score
  )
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
revoke execute on function public.note_newsletter_sender(uuid, text, text, text, text, text, real)
  from public, anon, authenticated;
grant execute on function public.note_newsletter_sender(uuid, text, text, text, text, text, real)
  to service_role;

-- The app's first Gmail pass (spec 062), now able to record a model suggestion from the
-- gmail-approval `score` action. A reader can't claim `reader` here: that is add_newsletter_sender.
drop function public.note_first_pass_sender(text, text, text, jsonb);
create function public.note_first_pass_sender(
  p_address text,
  p_display_name text,
  p_detected_as text,
  p_previews jsonb default '[]'::jsonb,
  p_found_by text default 'rules',
  p_model_version text default null,
  p_model_score real default null
) returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_address text := lower(btrim(coalesce(p_address, '')));
  v_result jsonb;
  v_sender uuid;
  v_preview jsonb;
begin
  if uid is null or not exists (select 1 from public.gmail_accounts g where g.owner_id = uid) then
    raise exception 'connect Gmail first' using errcode = '42501';
  end if;
  if v_address !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_address) > 320 then
    raise exception 'not an email address' using errcode = '22023';
  end if;
  if length(coalesce(p_display_name, '')) > 200 then
    raise exception 'the sender name is too long' using errcode = '22023';
  end if;
  if p_detected_as is null or p_detected_as not in ('substack', 'beehiiv', 'address', 'keyword', 'other') then
    raise exception 'unknown detection' using errcode = '22023';
  end if;
  if p_found_by is null or p_found_by not in ('rules', 'model')
    or (p_found_by = 'model') <> (p_model_version is not null and p_model_score is not null)
    or (p_found_by = 'rules' and (p_model_version is not null or p_model_score is not null)) then
    raise exception 'unknown finding' using errcode = '22023';
  end if;
  if p_previews is null or jsonb_typeof(p_previews) <> 'array' or jsonb_array_length(p_previews) > 5 then
    raise exception 'at most 5 previews' using errcode = '22023';
  end if;
  for v_preview in select value from jsonb_array_elements(p_previews) loop
    if jsonb_typeof(v_preview) <> 'object'
      or char_length(coalesce(v_preview ->> 'message_id', '')) not between 1 and 64
      or char_length(coalesce(v_preview ->> 'subject', '')) > 300
      or char_length(coalesce(v_preview ->> 'snippet', '')) > 200
      or (v_preview ->> 'received_at') is null then
      raise exception 'a preview is not valid' using errcode = '22023';
    end if;
  end loop;

  v_result := public.note_newsletter_sender(
    uid, v_address, p_display_name, p_detected_as, p_found_by, p_model_version, p_model_score
  );
  v_sender := (v_result -> 'sender' ->> 'id')::uuid;
  if v_result -> 'sender' ->> 'status' = 'pending' then
    for v_preview in select value from jsonb_array_elements(p_previews) loop
      perform public.note_newsletter_preview(
        v_sender,
        v_preview ->> 'message_id',
        v_preview ->> 'subject',
        v_preview ->> 'snippet',
        (v_preview ->> 'received_at')::timestamptz
      );
    end loop;
  end if;
  return v_result;
end;
$$;
revoke execute on function public.note_first_pass_sender(text, text, text, jsonb, text, text, real)
  from public, anon;
grant execute on function public.note_first_pass_sender(text, text, text, jsonb, text, text, real)
  to authenticated;

-- "Add" on a sender the reader found in their Gmail (spec 095 FR-016): approve it exactly as
-- approving a waiting sender does. A new sender is created approved and found by the reader; a
-- waiting or rejected one is approved and keeps how it was found; an approved one is unchanged.
-- The app then runs the spec 089 approval fetch, as for Approve.
create function public.add_newsletter_sender(p_address text, p_display_name text)
returns public.newsletter_senders
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_address text := lower(btrim(coalesce(p_address, '')));
  v_name text := nullif(btrim(coalesce(p_display_name, '')), '');
  v_row public.newsletter_senders;
begin
  if uid is null or not exists (select 1 from public.gmail_accounts g where g.owner_id = uid) then
    raise exception 'connect Gmail first' using errcode = '42501';
  end if;
  if v_address !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_address) > 320 then
    raise exception 'not an email address' using errcode = '22023';
  end if;
  if length(coalesce(v_name, '')) > 200 then
    raise exception 'the sender name is too long' using errcode = '22023';
  end if;
  insert into public.newsletter_senders (
    owner_id, address, display_name, detected_as, status, decided_at, found_by
  )
  values (uid, v_address, v_name, 'other', 'approved', now(), 'reader')
  on conflict on constraint newsletter_senders_owner_address_name_key do nothing
  returning * into v_row;
  if found then
    return v_row;
  end if;
  update public.newsletter_senders s set status = 'approved'
  where s.owner_id = uid
    and s.address = v_address
    and s.name_key = lower(regexp_replace(coalesce(v_name, ''), '\s+', ' ', 'g'))
    and s.status <> 'approved';
  select * into v_row from public.newsletter_senders s
  where s.owner_id = uid
    and s.address = v_address
    and s.name_key = lower(regexp_replace(coalesce(v_name, ''), '\s+', ' ', 'g'));
  return v_row;
end;
$$;
revoke execute on function public.add_newsletter_sender(text, text) from public, anon;
grant execute on function public.add_newsletter_sender(text, text) to authenticated;

-- Undo of Add for a sender the reader didn't have before (spec 095 FR-017): removes the sender and
-- everything fetched for it (items, images, previews and the fetch record cascade), so nothing is
-- left behind. Only the reader's own reader-added, approved sender, within 10 minutes of adding.
create function public.undo_add_newsletter_sender(p_sender_id uuid) returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  -- A running approval fetch row cascades with the sender; the app has already stopped it.
  delete from public.newsletter_senders s
  where s.id = p_sender_id
    and s.owner_id = uid
    and s.found_by = 'reader'
    and s.status = 'approved'
    and s.decided_at > now() - interval '10 minutes';
  return found;
end;
$$;
revoke execute on function public.undo_add_newsletter_sender(uuid) from public, anon;
grant execute on function public.undo_add_newsletter_sender(uuid) to authenticated;

-- The model bundle's private bucket. No policies: only the service key (worker, Edge Function)
-- can read it.
insert into storage.buckets (id, name, public) values ('classifier-models', 'classifier-models', false)
  on conflict (id) do nothing;
