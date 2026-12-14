-- Spec 064 (#123): Mark all read marks newsletters only. Stories (outlets and Bluesky) are never
-- marked by it, whatever the caller passes; an outlet id therefore marks nothing. The signature,
-- the "outlet or sender, not both" error and the hidden-item rule (spec 043) are unchanged.
create or replace function public.mark_all_read(p_up_to timestamptz, p_source_id uuid default null, p_sender_id uuid default null)
returns setof uuid
language plpgsql
volatile
security invoker
set search_path = ''
as $$
begin
  if p_source_id is not null and p_sender_id is not null then
    raise exception 'mark_all_read takes an outlet or a sender, not both' using errcode = '22023';
  end if;
  return query
  insert into public.reader_item_state (owner_id, item_id)
  select (select auth.uid()), f.id
  from public.feed_items f
  where not f.is_read
    and not f.item_hidden
    and f.source_kind = 'newsletter'
    and f.feed_time <= p_up_to
    and (p_source_id is null or f.source_id = p_source_id)
    and (p_sender_id is null or f.sender_id = p_sender_id)
    and (p_source_id is not null or not f.hidden)
  on conflict (owner_id, item_id) do nothing
  returning item_id;
end;
$$;
