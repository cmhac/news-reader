# Research: Source admin and seed list

## R1. CLI framework
**Decision**: stdlib `argparse` with subcommands. **Rationale**: no dependency, easy to test by calling `main(argv)`. **Alternatives**: typer/click (nicer help, extra deps); rejected for a small operator tool.

## R2. Reaching the database
**Decision**: PostgREST over HTTPS with `httpx`, service key as `apikey` and `Authorization` headers, behind a `Catalogue` interface. **Rationale**: the project MCP is not available to a local CLI; PostgREST needs no driver and is testable with `httpx.MockTransport`; the fake catalogue gives fast tests. **Alternatives**: `psycopg` direct (needs DATABASE_URL and a driver, and bypasses the API; the service key is what the plan names); `supabase-py` (large dependency tree).

## R3. Parsing feeds
**Decision**: `defusedxml.ElementTree` with small hand-written RSS 2.0, Atom 1.0 and Google News sitemap parsers extracting only link, title, published time. **Rationale**: avoids entity-expansion attacks, avoids `feedparser`'s body handling (we must not keep article text), few lines. **Alternatives**: `feedparser` (tolerant but returns bodies and is heavy); `lxml` (not needed).

## R4. Dates
**Decision**: RSS `pubDate` via `email.utils.parsedate_to_datetime`; Atom `published` or `updated` and sitemap `news:publication_date` via ISO 8601. A date-only value is accepted and flagged "no time of day" (the Newsday case). **Rationale**: matches the real formats.

## R5. Polite fetching
**Decision**: user agent `NewsReaderSourceAdmin/<version> (+contact from SOURCE_ADMIN_CONTACT env, default none)`, 15 s timeout, 5 MiB limit, one attempt, follow up to 3 redirects, honor nothing beyond that (no robots evasion, no header spoofing). **Rationale**: constitution VIII; Chris decided to poll robots-disallowed hosts anyway for the private build, so robots results are notes in the seed, not enforced here.

## R6. Seed file format and idempotency
**Decision**: YAML, `version: 1`, list of sources each with feeds; review metadata (`verification`, `notes`) lives only in the file. Import is validate-all-then-apply: parse the YAML into models, convert to contract `Source` and `Feed` models (validating every field), plan changes against the catalogue, then upsert by slug and (source, URL). Poll-state fields are never sent. **Alternatives**: JSON (no comments); adding review columns to the contract (out of scope; would need a contract change).

## R7. Seed contents and verification
**Decision**: build the 25-outlet list from project research notes (feasibility doc, Dec 7). Mark `verified` only where a dated check is on record; the tool's `verify` command re-checks from Chris's network. Feeds that could not be reached from the cloud environment ship `unverified` with the evidence in `notes`. This thread attempts live checks from its own sandbox as extra evidence and records the date.

## R8. Removing sources
**Decision**: count items first (contract cascade deletes them), require `--yes` plus typing the slug as `--confirm-slug <slug>`. **Rationale**: irreversible; Chris's no-retention decision means items are never expired otherwise.

## R9. Wiring
**Decision**: add `services/source-admin` to the root workspace members; the gates discover Python packages from there and key coverage floors by directory name. Start the floor at 90 lines, 90 branches, 90 functions (the constitution floor) and let the ratchet raise it.
