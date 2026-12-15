# Quickstart: check it by hand

1. `pnpm dev:web`, open `http://localhost:5173/sources?demo=reader` (a reader) and the administrator sample view if the sample app offers one (see `sources-settings.spec.ts` for the demo flags).
2. Every outlet row shows only the tick, logo and name, and "Not in your feed" when unticked. No arrow, no "Paused", no "Needs a look".
3. Search the page for Pause, Resume and Remove: none.
4. Untick and tick an outlet: the count line and the message update. Tap an outlet: its feed opens. Open "Request an outlet": the form works.
5. As the administrator the Requests section is still above Outlets.
6. `pnpm gate snug`, the Sources Playwright spec and `pnpm test` pass.
