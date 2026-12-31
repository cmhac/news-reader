# Database contract (spec 145)

Migration `supabase/migrations/<timestamp>_shared_newsletter_preview.sql`; test `supabase/tests/database/<NN>_shared_newsletter_preview.test.sql`.

## `public.shared_newsletter_preview(p_token text) returns table (sender_name text, subject text, image_url text)`

Security definer, stable, `search_path = ''`, executable by anon and authenticated. Returns no rows unless `p_token` matches `^[0-9a-f]{64}$`, a link with that token exists and its newsletter body exists (the same conditions as `shared_newsletter`). `sender_name` and `subject` come from the same expressions as `shared_newsletter`, cleaned with `clean_shared_newsletter` and the owner's addresses. `image_url` is the `url` of the item's `newsletter_featured_images` row at position 1 when it is not null (a remote address), and when `clean_shared_newsletter(url, addresses) = url`; otherwise null. Never returns `image_id`, storage paths or the body.
