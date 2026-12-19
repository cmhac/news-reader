# Quickstart: check the fix

1. `cd apps/client && npx vitest run src/pages/Admin.runs.test.tsx`
   Expected: all tests pass, including the two day-grouping tests at "15:00 UTC" and "00:10 UTC".
2. Prove the old window: run the same file with the system clock in the window, for example
   `faketime '2026-12-19 00:10:00' npx vitest run src/pages/Admin.runs.test.tsx` if `faketime` is installed, or temporarily remove the pin and see the 00:10 case fail.
   Expected: passes with the pin; the 00:10 case fails without it.
3. The pre-commit hook for any client commit passes regardless of the time of day.
