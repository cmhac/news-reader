-- Ingest contract update: store a batch of items, skipping any that already exist.
-- PostgREST bulk insert cannot do this: "ignore duplicates" fails with 409 on the partial unique
-- indexes (items_news_uniq, items_newsletter_uniq, items_bluesky_uniq). `on conflict do nothing`
-- without a target covers all three and is safe when two workers insert the same item at once.
--
-- The column list is explicit because `via_did` is generated. A new column on items must be added
-- here too (the full-item test in 09_insert_items_ignore.test.sql fails until it is).

create function public.insert_items_ignore(rows jsonb) returns setof public.items
language sql
security invoker
set search_path = ''
as $$
  insert into public.items (
    id, platform, external_id, url, title, description, image_url, published_at, first_seen_at,
    feed_time, created_at, source_id, feed_id, owner_id, sender_id, author_did, author_handle,
    post_kind, embed, reposter_did, reposter_handle
  )
  select
    coalesce(r.id, gen_random_uuid()), r.platform, r.external_id, r.url, r.title, r.description,
    r.image_url, r.published_at, coalesce(r.first_seen_at, now()), r.feed_time,
    coalesce(r.created_at, now()), r.source_id, r.feed_id, r.owner_id, r.sender_id, r.author_did,
    r.author_handle, r.post_kind, r.embed, r.reposter_did, r.reposter_handle
  from jsonb_populate_recordset(null::public.items, coalesce(rows, '[]'::jsonb)) as r
  on conflict do nothing
  returning *;
$$;

revoke execute on function public.insert_items_ignore(jsonb) from public, anon, authenticated;
grant execute on function public.insert_items_ignore(jsonb) to service_role;
