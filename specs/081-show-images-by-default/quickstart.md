# Quickstart: validate show images by default

1. `pnpm dev:web` and open `/?demo=1` (demo feed). Open a newsletter from a sender that was off before: pictures show, no banner, no images button in the bar, at 390 px and 1280 px.
2. Sources › Newsletter senders › Approved: no switch, no settings caret; Waiting senders still open recent emails.
3. Open a public share link (demo): the images notice and "Load images" are still there for the visitor.
4. Privacy page: the Images section matches `contracts/ui.md`.
5. `pnpm gate contracts --check`, `pnpm gate migration-tests`, `pnpm test`, worker `uv run pytest` in `services/gmail/newsletters`.
6. Visual QA (`visual-qa` skill) in light, dark and e-ink at 320, 390 and 1280; no gap where the banner was.
