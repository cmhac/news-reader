# Quickstart: check the headers stay put

```bash
cd apps/client
npx playwright test steady-headers --trace off
```

It passes on desktop and phone. To see it fail, remove the shared rule from `src/app.css` and run it
again: it names the two screens and how far apart they are.

By eye: open `/admin/outlets` and switch tabs, then go between Feed and Settings. The titles do not
move.
