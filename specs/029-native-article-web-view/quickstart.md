# Quickstart: native article web view

Run from the repository root. Cloud threads: `export PATH=/opt/node24/bin:$PATH` for `cap` steps; Android SDK setup as in `specs/027-native-shells/quickstart.md`.

## 1. Unit tests

```sh
pnpm --filter client test        # open-target rules, article route, bridge adapters
pnpm --filter desktop test       # article controller with a fake Electron
pnpm --filter @news-reader/article-view test
```

## 2. Frame screens in the browser (demo build, fake bridge)

```sh
pnpm --filter client e2e -- tests/ui/article-frame.spec.ts
pnpm gate snug
```

Expected: loading, page, after-link and did-not-load states in light, dark and e-ink; axe and Snug clean.

## 3. Desktop

```sh
pnpm native:desktop:smoke
```

Expected: the landing smoke test from spec 027 still passes; the article test opens a local test site in the frame, follows a link (pill host changes, Back in page enabled), goes back, signs in (cookie), restarts the shell and finds the cookie still sent.

## 4. Android

```sh
pnpm native:android:build        # compiles the plugin's Java with the app
# with an emulator (CI):
node apps/client/native-tests/android-smoke.mjs
```

Expected: landing check as in spec 027, then the plugin opens https://example.com over the app, a `state` event reports host `example.com` with loading false, screenshot `android-article.png`. The script then sets a cookie with Max-Age in the article page (over its own DevTools target), checks the app page does not see it, closes the view, force-stops and relaunches the app, opens the page again and checks the cookie is still sent (SC-002).

Hardware back (FR-011): while the article view is open, back goes back in the page when it can, otherwise back in the app (to the feed); Capacitor's core has no back handling of its own without `@capacitor/app`.

## 5. iOS (CI, `ios` label, or a Mac)

```sh
pnpm native:ios:build
bash apps/client/native-tests/ios-smoke.sh
```

Expected: the Swift plugin compiles; the landing smoke test still passes.

iOS sign-in persistence (SC-002) is a manual simulator step for now, because the iOS smoke script has no DevTools access to the article view: open an item, sign in on a test site (a cookie with Max-Age), quit the app from the app switcher, relaunch, open the same site and check it still sees the sign-in. `WKWebsiteDataStore.default()` is the persistent store (research R3). Status: not yet run; to do with the device builds feature.

## 6. By hand on a device (after device builds)

Open a news item, sign in to a publisher with email and password, quit the app fully, reopen, open another article from that publisher: still signed in.

## Notes on test-only code

- `?demo=article` and `?demo=article-offline` (`apps/client/src/native/demoArticle.ts`) exist only in the development sample app (no Supabase configured). They stand in a sample native view so the frame can be recorded and reviewed without a phone or Electron (FR-022): a sample publisher page at the client's rectangle, a link to a second site, back and forward, and every load failing for the did-not-load state. A configured build never installs them.
- `apps/client/src/test-setup.ts` raises Testing Library's async wait to 4 s, because the commit hook runs the client's tests beside other packages' suites and a 1 s wait for the same result sometimes ran out. Assertions are unchanged.
