# Quickstart: Keep Android article links in the browser sheet

## Automated

- `pnpm --filter client test -- browserSessionPatch` checks the installed plugin carries the patch.
- CI job "Android shell" runs `apps/client/native-tests/android-smoke.mjs`: it opens `https://example.com/` twice through the Browser plugin, with Back in between, and requires a Chrome activity on top and the `browserPageLoaded` event on each open. Its log prints `Android browser session OK (open 1)` and `(open 2)`.
- Local (needs an emulator with Chrome and KVM): `pnpm native:android:build`, then `node apps/client/native-tests/android-smoke.mjs`.

## Device check for Chris (Android phone)

1. Install the New York Times app and open it once. In Android Settings › Apps › NYTimes › Open by default, make sure "Open supported links" is on and nytimes.com is listed (this is what makes Chrome hand NYT links to the app).
2. Install a build of the news reader that includes this change (a dev pre-release APK from a `v*-dev.N` tag, or a debug build).
3. Make sure Chrome is the phone's default browser.
4. In the feed, tap an NYT item. Expected: the article opens in the browser sheet over the news reader (app-colored toolbar, close button), not in the NYT app.
5. Close the sheet, tap a second NYT item. Expected: sheet again.
6. Inside the article, tap a link to another nytimes.com story. Expected: it loads in the same sheet.
7. Go to the home screen, come back to the news reader, tap an NYT item. Expected: sheet.
8. Optional: with Samsung Internet or Firefox as default browser, repeat step 4 and note what happens (other browsers may treat sessions differently; not a failure of this feature).

Report results as: step, phone model, Android version, result.
