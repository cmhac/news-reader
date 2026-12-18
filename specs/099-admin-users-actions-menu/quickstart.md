# Quickstart: Admin users actions menu

1. `pnpm --filter @news-reader/client test -- Admin.users` passes.
2. `pnpm dev:web`, open `/?demo=admin` style demo (see spec 078 quickstart) as the owner, Admin, Users.
3. Each non-owner account shows one ⋯ button and no action buttons. The menu on a reader reads Suspend, Delete…, Make admin. Pick Suspend: the same confirmation sheet appears.
4. Escape or a tap outside closes the menu; the owner's own row has no menu.
5. Check light, dark and e-ink at phone width (`visual-qa` skill, `pnpm gate snug`).
