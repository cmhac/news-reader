# Quickstart: validate spec 020

1. `pnpm gate contracts --check`: schemas, generated types, fixtures and versions agree (`address` present, VERSION 2.1.0).
2. `uv run pytest services/gmail/newsletters/tests/test_nl_detect.py`: address rule, order and the Headline Club regression pass.
3. `pnpm gate contract-guard` on branch `020-sender-address-tagging`: passes; on any other feature branch the same diff still fails.
4. Local database: `supabase db reset --local && supabase test db`: the domain accepts `address` and still rejects unknown values.
5. After merge and deploy to dev: the next new sender whose address contains "newsletter" shows `address` in `gmail-newsletters senders list`. Existing rows are unchanged until Chris edits them.
