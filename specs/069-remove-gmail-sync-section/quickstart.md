# Quickstart: check the Settings change

1. `pnpm dev:web`, open `/settings?demo=reader` (or sign in with a connected reader).
2. Connected with sync on: the Gmail section shows the connection line and Disconnect Gmail; no "Gmail sync" text.
3. Read-only grant (demo reader): no "Gmail sync: off", no Turn on in Settings; `/feed` still shows the "Keep Gmail in sync" notice with its Turn on button.
4. Needs reconnect: reconnect message and Connect Gmail still show.
5. Not connected: "Gmail is not connected" text and Connect Gmail, unchanged.
6. Automated: `pnpm --filter client test SettingsGmail`, and the Playwright spec `apps/client/tests/ui/gmail-sync.spec.ts`.
