# Quickstart: Keep my place in a newsletter

1. `pnpm dev:web`, open `/?demo=reader`, open a long newsletter, scroll down, reload the page: it opens at the same place.
2. Go back to the feed and open the same newsletter again: same place. Open another newsletter: it starts at the top.
3. Scroll to the very end, reload: it opens at the top.
4. Turn on E-reader mode, go to page 4, reload: the same part of the text.
5. Change the text size from ⋯, reload: still the same part of the text.
6. Automated: from `apps/client`, `npx playwright test tests/ui/letter-place.spec.ts` and `pnpm test` (Vitest).
7. Device check for Chris: on the Android PWA, open a long newsletter, switch apps for a few minutes, return.
