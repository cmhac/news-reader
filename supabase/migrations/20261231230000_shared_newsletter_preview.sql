-- Spec 145 (#267): link previews for shared newsletter links. A small public read path for the page
-- that carries the preview tags: the cleaned sender name and subject, and the letter's featured
-- picture only when it is a remote address that the cleaning leaves unchanged. It returns nothing for
-- a token that is malformed, unknown, turned off or whose newsletter body is gone, exactly like
-- shared_newsletter, and never returns a stored copy, a storage path or the body.
create function public.shared_newsletter_preview(p_token text)
returns table (sender_name text, subject text, image_url text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_item uuid;
  v_owner uuid;
  v_addrs text[];
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    return;
  end if;
  select s.item_id, s.owner_id into v_item, v_owner from public.newsletter_shares s where s.token = p_token;
  if v_item is null then
    return;
  end if;
  select array_remove(array[(select u.email::text from auth.users u where u.id = v_owner)]
    || coalesce((select array_agg(g.email::text) from public.gmail_accounts g where g.owner_id = v_owner), '{}'), null)
    into v_addrs;
  return query
  select
    public.clean_shared_newsletter(coalesce(nullif(ns.display_name, ''), ns.address), v_addrs)::text,
    public.clean_shared_newsletter(i.title, v_addrs)::text,
    (select f.url
       from public.newsletter_featured_images f
      where f.item_id = i.id
        and f.position = 1
        and f.url is not null
        and public.clean_shared_newsletter(f.url, v_addrs) = f.url)::text
  from public.items i
  join public.newsletter_bodies b on b.item_id = i.id
  left join public.newsletter_senders ns on ns.id = i.sender_id
  where i.id = v_item and i.owner_id = v_owner and i.platform = 'newsletter';
end;
$$;
revoke execute on function public.shared_newsletter_preview(text) from public, anon, authenticated;
grant execute on function public.shared_newsletter_preview(text) to anon, authenticated;
