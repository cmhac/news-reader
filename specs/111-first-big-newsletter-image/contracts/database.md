# Contract: database (spec 111)

No table, column, view or schema change; `packages/contracts/VERSION` and generated types are unchanged.

- Function `public.featured_image_recheck(p_since timestamptz) returns integer`: `security definer`, service role only. Sets `newsletter_bodies.featured_checked_at = null` for letters whose item `feed_time >= p_since`, and returns how many rows changed. Idempotent. The migration calls it once with `now() - interval '30 days'`.
- Migration `20261219220000_featured_image_recheck.sql`, database test `supabase/tests/database/40_featured_image_recheck.test.sql`: only the service role may call it; letters inside the window are reset, older ones are not; a second call changes nothing new for already-null rows.
