# Quickstart: Never touch Gmail spam

## Local checks

1. `pnpm --filter ./services/gmail/newsletters test` (or `uv run pytest` there): the new tests cover skip-on-SPAM before any full read, Trash and Sent too, mail moved out of Spam handled normally, the fixture match, and the pacer cost.
2. `pnpm --filter @news-reader/client test`: the first pass and quick fetch queries come from `OUT_OF_BOUNDS_QUERY` and match the fixture.
3. Privacy page: Playwright public pages suite; visual QA report and recording.

## Dev check after merge (Chris)

1. Find (or wait for) a newsletter-like email in Spam in the connected Gmail.
2. After the next 10-minute run, confirm no new waiting sender appears for it on the Senders page.
3. Render logs for the Gmail worker show the run's `skipped` count rising, with no body read for that message.
