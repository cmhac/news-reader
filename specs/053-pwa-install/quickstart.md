# Quickstart: Make the web app installable as a PWA

## Automated checks

```bash
pnpm --filter client test          # manifest, icons, sw decisions, registration, verifyCode, useSignIn
pnpm --filter @news-reader/ui test # SignInPanel code field
pnpm check:tooling                 # auth templates mapping
pnpm --filter client e2e -- tests/ui/pwa.spec.ts
```

Expected: all pass. `pwa.spec.ts` checks the manifest and icons are served, links in standalone display mode open in a new context, and the code sign-in success and failure paths.

## Build check (local)

```bash
pnpm --filter client build && ls apps/client/dist/sw.js apps/client/dist/manifest.webmanifest
```

`dist/sw.js` contains the version and the list of `/assets/` files.

## After merge (dev)

1. The "Deploy dev" workflow's Auth config step reports `mailer_otp_length`, the two subjects and templates as applied (or up to date).
2. In desktop Chrome, open https://news-reader-dev.vercel.app, DevTools › Application › Manifest: no installability errors; Service workers: `sw.js` activated.

## Device checks for Chris

Install:
- **Android (Chrome)**: open the dev site › menu › "Add to Home screen" › Install. The News icon appears; it opens without an address bar.
- **iPhone (Safari)**: open the dev site › Share › "Add to Home Screen" › Add.
- **Mac/PC (Chrome or Edge)**: install icon in the address bar, or menu › "Cast, save and share" › "Install page as app". Safari on macOS: File › "Add to Dock".

Then, on Android and iPhone:
1. Signed out, ask for a sign-in email; type the 6-digit code in the installed app. Expect the feed.
2. Sign out, then "Continue with Google". Record whether you come back to the installed app signed in (iPhone may keep you in Safari; that is a finding, not a failure).
3. Android only: tap the emailed link instead; expect the installed app to open and sign in.
4. Open a news story: expect it outside the app window (overlay on Android, Safari view or Safari on iPhone). Close it: the feed is where it was.
5. Open a newsletter: expect it inside the app.
6. iPhone finding: sign in to a publisher in the story overlay, close it, open another story from the same publisher. Record whether you are still signed in.
7. After the next merge to main deploys, open the installed app: expect the new version on the first or second launch, still signed in.
8. Turn on airplane mode, open the installed app: expect the app's own screen and its "no connection" state, not the browser's.
