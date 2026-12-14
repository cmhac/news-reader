-- Spec 062 new user onboarding. Schemas: packages/contracts/schemas (reader-source, reader-settings,
-- onboarding-state, gmail-account). Rules: specs/062-new-user-onboarding/data-model.md and
-- contracts/database.md.
--
-- 1. Readers choose their outlets: reader_sources (spec 007) is the list of chosen outlets, and an
--    outlet with no row is left out of the reader's feed. Existing readers keep what they see now.
-- 2. Onboarding state per account, on reader_settings.
-- 3. The first Gmail pass runs in the reader's app; these functions let it run once per connection
--    and save waiting senders and text previews to the reader's own account only.

-- 1. Chosen outlets ---------------------------------------------------------------------------

-- Everyone who has an account now keeps every outlet they had not hidden (FR-004).
insert into public.reader_sources (owner_id, source_id)
select u.id, s.id
from auth.users u
cross join public.sources s
where not exists (
  select 1 from public.reader_hidden_sources h where h.owner_id = u.id and h.source_id = s.id
)
on conflict do nothing;

comment on table public.reader_sources is
  'Outlets a reader chose for their feed (spec 062). No row means the outlet''s news is left out of the feed.';

-- The feed view: `hidden` now means "an outlet the reader did not choose". Same columns, same order.
create or replace view public.feed_items with (security_invoker = true) as
select
  i.id,
  i.feed_time,
  to_jsonb(i) as item,
  (s.item_id is not null) as is_read,
  s.read_at,
  i.source_id,
  i.sender_id,
  (case i.platform
    when 'news' then coalesce(src.name, '')
    when 'newsletter' then coalesce(ns.display_name, ns.address, '')
    else coalesce(i.author_handle, '')
  end)::text as source_name,
  (case i.platform
    when 'news' then 'outlet'
    when 'newsletter' then 'newsletter'
    else 'bluesky'
  end)::text as source_kind,
  (i.source_id is not null and rs.source_id is null) as hidden,
  (case when i.platform = 'news' then l.avatar_url end)::text as source_avatar_url,
  (case when i.platform = 'newsletter' and ns.always_load_remote_images then (
    select jsonb_agg(
      jsonb_build_object('url', f.url, 'storage_path', ni.storage_path, 'width', f.width, 'height', f.height)
      order by f.position)
    from public.newsletter_featured_images f
    left join public.newsletter_images ni on ni.id = f.image_id
    where f.item_id = i.id
  ) end) as featured_images,
  (hi.item_id is not null) as item_hidden
from public.items i
left join public.reader_item_state s
  on s.item_id = i.id and s.owner_id = (select auth.uid())
left join public.sources src on src.id = i.source_id
left join public.newsletter_senders ns on ns.id = i.sender_id
left join public.source_logos() l on l.source_id = i.source_id
left join public.reader_sources rs
  on rs.source_id = i.source_id and rs.owner_id = (select auth.uid())
left join public.reader_hidden_items hi
  on hi.item_id = i.id and hi.owner_id = (select auth.uid())
where i.platform in ('news', 'newsletter', 'bluesky');

-- Counts: an outlet is `hidden` when the reader did not choose it. Same return type.
create or replace function public.feed_unread_counts()
returns table (
  source_id uuid, sender_id uuid, source_name text, source_kind text, unread bigint, total bigint,
  hidden boolean, avatar_url text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select k.source_id, k.sender_id, max(k.source_name), k.source_kind,
    count(*) filter (where k.unread), count(*) filter (where k.item),
    coalesce(bool_or(k.hidden), false),
    (select l.avatar_url from public.source_logos() l where l.source_id = k.source_id)
  from (
    select f.source_id, f.sender_id, f.source_name, f.source_kind,
      not f.is_read and not f.item_hidden as unread, true as item, f.hidden
    from public.feed_items f
    union all
    select s.id, null, s.name, 'outlet', false, false,
      not exists (
        select 1 from public.reader_sources rs
        where rs.source_id = s.id and rs.owner_id = (select auth.uid())
      )
    from public.sources s
    where s.active
    union all
    select null, ns.id, coalesce(ns.display_name, ns.address), 'newsletter', false, false, false
    from public.newsletter_senders ns
    where ns.owner_id = (select auth.uid()) and ns.status = 'approved'
  ) k
  group by k.source_id, k.sender_id, k.source_kind
  order by k.source_kind, max(k.source_name);
$$;

-- The hide list is replaced by the chosen list.
drop table public.reader_hidden_sources;

-- 2. Onboarding state -------------------------------------------------------------------------

alter table public.reader_settings
  add column onboarding_state text
    check (onboarding_state in ('not_started', 'in_progress', 'finished', 'skipped')),
  add column onboarding_step smallint check (onboarding_step between 1 and 4),
  add column onboarding_updated_at timestamptz;

revoke update on public.reader_settings from authenticated;
grant update (theme, onboarding_state, onboarding_step, onboarding_updated_at)
  on public.reader_settings to authenticated;

-- Saves the caller's onboarding state without touching their theme. A step goes with in_progress only.
create function public.set_onboarding(p_state text, p_step smallint default null)
returns void
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_state is null or p_state not in ('not_started', 'in_progress', 'finished', 'skipped') then
    raise exception 'unknown onboarding state' using errcode = '22023';
  end if;
  if (p_state = 'in_progress') <> (p_step is not null) or (p_step is not null and p_step not between 1 and 4) then
    raise exception 'a step from 1 to 4 goes with in_progress only' using errcode = '22023';
  end if;
  insert into public.reader_settings (owner_id, onboarding_state, onboarding_step, onboarding_updated_at)
  values (uid, p_state, p_step, now())
  on conflict (owner_id) do update
    set onboarding_state = excluded.onboarding_state,
        onboarding_step = excluded.onboarding_step,
        onboarding_updated_at = excluded.onboarding_updated_at;
end;
$$;
revoke execute on function public.set_onboarding(text, smallint) from public, anon;
grant execute on function public.set_onboarding(text, smallint) to authenticated;

-- 3. First Gmail pass -------------------------------------------------------------------------

alter table public.gmail_accounts
  add column first_pass_started_at timestamptz,
  add column first_pass_finished_at timestamptz,
  add column first_pass_checked integer check (first_pass_checked >= 0),
  add column first_pass_senders integer check (first_pass_senders >= 0),
  add column first_pass_back_to timestamptz;

-- Connections made before this change had their mail read by the background job already.
update public.gmail_accounts
set first_pass_started_at = connected_at, first_pass_finished_at = connected_at;

-- True once per connection: a disconnect deletes the row, so a new connection gets a new pass.
create function public.start_gmail_first_pass()
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  update public.gmail_accounts set first_pass_started_at = now()
  where owner_id = uid and first_pass_started_at is null;
  return found;
end;
$$;
revoke execute on function public.start_gmail_first_pass() from public, anon;
grant execute on function public.start_gmail_first_pass() to authenticated;

-- Records how far the pass got, once.
create function public.finish_gmail_first_pass(p_checked integer, p_senders integer, p_back_to timestamptz)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  update public.gmail_accounts
  set first_pass_finished_at = now(),
      first_pass_checked = greatest(coalesce(p_checked, 0), 0),
      first_pass_senders = greatest(coalesce(p_senders, 0), 0),
      first_pass_back_to = p_back_to
  where owner_id = uid and first_pass_started_at is not null and first_pass_finished_at is null;
  return found;
end;
$$;
revoke execute on function public.finish_gmail_first_pass(integer, integer, timestamptz) from public, anon;
grant execute on function public.finish_gmail_first_pass(integer, integer, timestamptz) to authenticated;

-- Saves one sender the first pass found, with up to 5 text previews, for the caller only. Uses the
-- worker's own functions, so the background job finds the same row and never a second one.
-- Decided senders are returned unchanged and get no previews (constitution VIII, spec 052).
create function public.note_first_pass_sender(
  p_address text,
  p_display_name text,
  p_detected_as text,
  p_previews jsonb default '[]'::jsonb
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

  v_result := public.note_newsletter_sender(uid, v_address, p_display_name, p_detected_as);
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
revoke execute on function public.note_first_pass_sender(text, text, text, jsonb) from public, anon;
grant execute on function public.note_first_pass_sender(text, text, text, jsonb) to authenticated;
