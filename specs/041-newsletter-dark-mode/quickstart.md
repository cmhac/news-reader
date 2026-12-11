# Quickstart: check newsletter dark mode

## Automated

1. `pnpm --filter @news-reader/client test -- darkColors newsletterHtml newsletterDark useFrameMode Letter` runs the unit and fixture tests: color parsing, role rules, contrast of every rewritten text color against its background (at least 4.5:1), black area on white-page fixtures, light and e-ink output unchanged, re-render on mode change.
2. `pnpm gate snug` and the Playwright UI suite (`apps/client/tests/ui/newsletter-dark.spec.ts`) check the frame in light, dark and e-ink with axe.

## By hand (web)

1. `pnpm dev:web`, sign in to dev (or use the demo feed), open Settings and choose Dark.
2. Open a newsletter. Expected: no white block; page black, text light, links keep their color, divider lines dark grey, pictures slightly dimmed.
3. With the letter open, switch to Light, then E-ink. Expected: the letter changes at once; Light shows the sender's own colors; E-ink black on white with grey pictures. Loaded images stay loaded.
4. Set the app to follow the device and switch the operating system between light and dark. Expected: the open letter follows.

## On real dev newsletters

The spike tooling in the project files (`newsletter-dark-spike/`) records the real dev letters side by side; rerun it against this branch's `prepareNewsletter` to compare with the spike recording before the pull request is marked ready. Real mail stays out of the repository.
