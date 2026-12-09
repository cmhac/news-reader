-- Spec 018, Bluesky news ingest: remove the old feed pipeline and everything it stored.
-- Chris's decision (Dec 9, 2026): the RSS and sitemap poller and the Open Graph enricher are dropped
-- completely, and all data they stored is deleted. Rules: specs/018-bluesky-news-ingest/data-model.md
-- ("Removed") and research.md R13.
--
-- Deleted data: every news item and every source. Reader source selections go with their source and
-- read marks go with their item (both by cascade). The catalogue restarts from the seed's Bluesky
-- accounts, which the seed sync imports after this migration.
-- Not touched: newsletter items and bodies, senders, readers and their settings, Gmail accounts and
-- tokens, the readers' own Bluesky accounts and follows, worker runs and the error log.

delete from public.items where platform = 'news';
delete from public.sources;

drop function public.claim_due_enrichment(integer, interval, public.enrichment_kind);
drop function public.claim_due_feeds(integer, interval);

drop table public.enrichment_queue;
drop table public.feed_runs;

-- Dropping items.feed_id would silently drop the per-platform rule too, because the rule names the
-- column. Drop the rule on purpose and put it back without the column.
alter table public.items drop constraint items_platform_fields;
drop index public.items_feed_id_idx;
alter table public.items drop column feed_id;
alter table public.items add constraint items_platform_fields check (
  (
    platform = 'news'
    and source_id is not null
    and owner_id is null and sender_id is null
    and author_did is null and author_handle is null and post_kind is null and embed is null
    and reposter_did is null and reposter_handle is null
  ) or (
    platform = 'newsletter'
    and owner_id is not null and sender_id is not null
    and source_id is null
    and author_did is null and author_handle is null and post_kind is null and embed is null
    and reposter_did is null and reposter_handle is null
  ) or (
    platform = 'bluesky'
    and author_did is not null and author_handle is not null and post_kind is not null
    and source_id is null and owner_id is null and sender_id is null
    and (post_kind = 'repost') = (reposter_did is not null)
    and (post_kind = 'repost') = (reposter_handle is not null)
  )
);

drop table public.feeds;

-- The same function as before without feed_id. The column list is explicit because `via_did` is
-- generated; a new column on items must be added here too.
create or replace function public.insert_items_ignore(rows jsonb) returns setof public.items
language sql
security invoker
set search_path = ''
as $$
  insert into public.items (
    id, platform, external_id, url, title, description, image_url, published_at, first_seen_at,
    feed_time, created_at, source_id, owner_id, sender_id, author_did, author_handle,
    post_kind, embed, reposter_did, reposter_handle
  )
  select
    coalesce(r.id, gen_random_uuid()), r.platform, r.external_id, r.url, r.title, r.description,
    r.image_url, r.published_at, coalesce(r.first_seen_at, now()), r.feed_time,
    coalesce(r.created_at, now()), r.source_id, r.owner_id, r.sender_id, r.author_did,
    r.author_handle, r.post_kind, r.embed, r.reposter_did, r.reposter_handle
  from jsonb_populate_recordset(null::public.items, coalesce(rows, '[]'::jsonb)) as r
  on conflict do nothing
  returning *;
$$;

drop domain public.feed_kind;
drop domain public.feed_run_status;
drop domain public.enrichment_kind;
drop domain public.enrichment_status;
