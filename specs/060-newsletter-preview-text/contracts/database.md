# Database contract: spec 060

Migration `supabase/migrations/20261212190000_newsletter_preview_version.sql`:

- `alter table public.newsletter_bodies add column preview_version smallint check (preview_version >= 1);`
- `create index newsletter_bodies_preview_idx on public.newsletter_bodies (owner_id) where preview_version is null;`

No policy changes: the worker writes with the service key, and readers already have select on their own bodies. The column is not shown to the client.

Worker requests (PostgREST, service key):

- Backlog: `GET /newsletter_bodies?select=item_id,html,items(title)&owner_id=eq.<owner>&or=(preview_version.is.null,preview_version.lt.<v>)&order=created_at.desc&limit=50`
- Save: `PATCH /items?id=eq.<item>` `{"description": <text|null>}`, then `PATCH /newsletter_bodies?item_id=eq.<item>` `{"preview_version": <v>}`
- Insert: `POST /newsletter_bodies` gains `"preview_version": <v>`

pgTAP `supabase/tests/database/25_newsletter_preview_version.test.sql`: the column exists and is smallint and nullable; the check rejects 0; the index exists; a reader still sees only their own body rows.
