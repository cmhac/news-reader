-- Ingest contract update: claim due enrichment entries exclusively.
-- One entry per domain per call, and none for a domain that already has a live lease (the worker
-- spaces requests per domain), oldest first. `processing`
-- plus a future next_attempt_at is the lease: if a run dies, the lease passes and the entry is due again.
-- The due conditions are repeated in the locking query so a row another run changed a moment ago is
-- re-checked after the lock and dropped, never returned twice.

create function public.claim_due_enrichment(
  max_rows integer default 50,
  lease interval default interval '10 minutes',
  entry_kind public.enrichment_kind default 'open_graph'
) returns table (
  id uuid,
  item_id uuid,
  domain text,
  attempts integer,
  next_attempt_at timestamptz,
  url text,
  description text,
  image_url text
)
language sql
security invoker
set search_path = ''
as $$
  with candidates as (
    select c.id
    from (
      select distinct on (q.domain) q.id, q.next_attempt_at
      from public.enrichment_queue q
      where q.kind = entry_kind
        and q.status in ('pending', 'failed', 'processing')
        and q.next_attempt_at <= now()
        and not exists (
          select 1 from public.enrichment_queue p
          where p.domain = q.domain and p.kind = q.kind
            and p.status = 'processing' and p.next_attempt_at > now()
        )
      order by q.domain, q.next_attempt_at, q.id
    ) c
    order by c.next_attempt_at, c.id
    limit greatest(max_rows, 0)
  ),
  locked as (
    select q.id
    from public.enrichment_queue q
    where q.id in (select id from candidates)
      and q.status in ('pending', 'failed', 'processing')
      and q.next_attempt_at <= now()
    for update skip locked
  ),
  claimed as (
    update public.enrichment_queue q
    set status = 'processing', attempts = q.attempts + 1, next_attempt_at = now() + lease
    from locked
    where q.id = locked.id
    returning q.id, q.item_id, q.domain, q.attempts, q.next_attempt_at
  )
  select c.id, c.item_id, c.domain, c.attempts, c.next_attempt_at, i.url, i.description, i.image_url
  from claimed c
  join public.items i on i.id = c.item_id
  order by c.next_attempt_at, c.id;
$$;

revoke execute on function public.claim_due_enrichment(integer, interval, public.enrichment_kind)
  from public, anon, authenticated;
grant execute on function public.claim_due_enrichment(integer, interval, public.enrichment_kind)
  to service_role;
