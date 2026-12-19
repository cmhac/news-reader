-- Spec 111: the featured picture is now the first big picture (800 x 400), with spec 044's
-- largest-picture rule as the fallback. Letters already checked under the old rule are marked
-- unchecked again so the Gmail worker's catch-up chooses them once more, 20 letters per reader
-- per run. Their current pictures stay on the cards until each letter is chosen again.

create or replace function public.featured_image_recheck(p_since timestamptz)
returns integer
language sql
security definer
set search_path = ''
as $$
  with changed as (
    update public.newsletter_bodies b
    set featured_checked_at = null
    from public.items i
    where i.id = b.item_id
      and i.feed_time >= p_since
      and b.featured_checked_at is not null
    returning 1
  )
  select count(*)::integer from changed;
$$;

revoke all on function public.featured_image_recheck(timestamptz) from public, anon, authenticated;
grant execute on function public.featured_image_recheck(timestamptz) to service_role;

select public.featured_image_recheck(now() - interval '30 days');
