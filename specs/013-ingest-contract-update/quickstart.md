# Quickstart: validating the ingest contract update

Prerequisites: `dockerd` running and the Supabase CLI (see project memory for the cloud-thread recipe), `pnpm install` done.

1. `supabase db reset --local && supabase test db` runs the new pgTAP files 09, 10 and 11 with the existing ones.
2. `pnpm --filter @news-reader/contracts test` runs schema and fixture tests; `pnpm --filter @news-reader/contracts test:db` runs the table match and the two-connection claim concurrency test.
3. `pnpm gate contracts --check` confirms generated types match and versions were raised.
4. `uv run pytest packages/worker-core` runs the unit tests; the integration test runs a fetch pass twice against the local stack and expects no 409 and no second-pass writes.
5. By hand against the local stack: `curl -X POST $URL/rest/v1/rpc/insert_items_ignore -H "apikey: $SECRET" -d '{"rows":[...]}'` twice; the second response is `[]`.
