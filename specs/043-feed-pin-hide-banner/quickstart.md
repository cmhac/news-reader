# Quickstart: spec 043

Prerequisites: `pnpm install`; for the database test Docker + Supabase CLI (`supabase start`); `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium` for Playwright.

1. Database: `supabase db reset --local && supabase test db` → `22_hidden_items.test.sql` passes.
2. Contracts: `pnpm gate contracts --check --base origin/main` → VERSION 4.6.0, generated types in sync.
3. Unit tests: `pnpm --filter @news-reader/ui test`, `pnpm --filter @news-reader/client test`.
4. UI: `pnpm dev:web` (demo backend), open `/feed`:
   - Unread newsletters sit first under "Unread newsletters"; open one, go back: it is still there, read. Open Sources and come back: it is in its date place.
   - Desktop: ⋯ on an item → Hide → item gone, "Hidden · Undo"; Undo brings it back.
   - Phone viewport with touch (`pnpm --filter @news-reader/client exec playwright test tests/ui/feed-pin-hide.spec.ts`): swipe left past a third hides.
   - All sources ▾ → Show hidden items on → hidden items show dimmed with "Hidden"; menu → Unhide.
   - With waiting senders and Gmail connected (demo backend has both), the banner shows "N new newsletter senders to review"; Review opens Sources › Newsletter senders; close hides it until another sender arrives.
5. Visual QA: `visual-qa` skill, light/dark/e-ink, compare with `design/png/`.
