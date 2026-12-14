# Database contract (spec 057)

Migration `supabase/migrations/20261214130000_newsletter_shares.sql`; tests `supabase/tests/database/26_newsletter_shares.test.sql`.

## Table `public.newsletter_shares`

See [data-model.md](../data-model.md). RLS on. `revoke all` from anon and authenticated, then `grant select, delete` to authenticated; policies `owner_id = auth.uid()` for select and delete.

## `public.share_newsletter(p_item_id uuid) returns text`

Security definer, `search_path = ''`, executable by authenticated only. Returns the live token for the caller's newsletter item, creating one if none exists. Raises `42501` when the item is not a newsletter owned by the caller (or does not exist), so nobody learns whether another reader's item exists.

## `public.shared_newsletter(p_token text) returns table (sender_name text, subject text, sent_at timestamptz, html text)`

Security definer, stable, executable by anon and authenticated. Returns no rows unless `p_token` matches `^[0-9a-f]{64}$` and a link with that token exists and its newsletter body exists. `html` is `clean_shared_newsletter(body, addresses of the owner)`.

## `public.clean_shared_newsletter(p_html text, p_addresses text[]) returns text`

Immutable, `search_path = ''`, not executable by anon or authenticated (called only inside `shared_newsletter` and by tests as the owner role). Applies the rules in [research.md R2](../research.md) in this order: footer cut (it needs the personal links to find the footer), anchors with an address, personal anchors, tracking pixels, address replacement. The subject gets the same cleaning (only the address replacement can apply).

## Unchanged

- Rejecting a sender (`newsletter_senders` update to `rejected`) already deletes its items; links go with them by cascade.
