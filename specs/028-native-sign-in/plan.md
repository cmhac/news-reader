# Implementation Plan: Native sign-in

**Branch**: `028-native-sign-in` | **Date**: 2026-12-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/028-native-sign-in/spec.md`

## Summary

Sign-in inside the shells from spec 027. One app link, `io.chrishacker.newsreader://sign-in`, is registered on Android (intent filter), iOS (URL type) and desktop (Electron protocol client, single instance). In a shell, the client's Supabase client uses the PKCE flow and every sign-in (email link, Google, connect Gmail) asks Supabase to return to the app link. Google's consent page opens outside the web view: the Capacitor Browser plugin (SFSafariViewController / Chrome Custom Tabs) on phones, the system browser on desktop. The returned link reaches one client function, `finishReturn`, that exchanges the code for a session (or shows the matching error); the existing intent and Gmail-grant code (spec 015) then runs unchanged. The desktop main process turns an app link into `app://news-reader/sign-in?…` and loads it in its one window. The web app keeps its current implicit flow and returns to the website. The dev allow-list in `supabase/config.jsonc` gains `io.chrishacker.newsreader://sign-in`.

## Technical Context

**Language/Version**: TypeScript 6 (client, desktop, ui), Swift/XML config for the native projects; Node 22 for the repo, Node 24 where the Capacitor CLI runs (spec 027)

**Primary Dependencies**: `@supabase/supabase-js` 2.120.0 (existing), `@capacitor/app` 9.0.2 and `@capacitor/browser` 9.0.2 (new, official Capacitor plugins matching Capacitor 9.1.1), Electron 45.6.2 (existing), Ionic React 9 (existing)

**Storage**: Supabase auth's own local storage on the device (PKCE code verifier, session); the existing sessionStorage intent flag. No database change.

**Testing**: Vitest (client, ui, desktop unit tests, 100% changed lines), Playwright UI suites with axe and Snug (sign-in panel waiting state), Playwright Electron smoke (app link on cold start and second instance), Android emulator smoke (app link via `am start -a VIEW -d`), iOS simulator smoke (`simctl openurl`) on the `ios` label

**Target Platform**: Android 7+ emulator/devices, iOS simulator (macOS CI), Electron on Linux (CI), Mac and Windows (same code); browsers unchanged

**Project Type**: cross-platform client + desktop shell

**Performance Goals**: app link to signed-in feed in under 10 s (SC-001)

**Constraints**: Google never in a web view (027 FR-025); no new Google/Apple credentials (SC-006); web sign-in unchanged (FR-014); no token in logs, storage or addresses beyond what supabase-js itself keeps (015 rules)

**Scale/Scope**: one reader per device; three platforms; about 10 source files changed

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I Spec-driven | Spec 028 via `/speckit-specify` on the hook's branch, clarify answered by the coordinator, approved | Pass |
| II Chris merges | Coordinator tells the thread when to merge under Chris's phase-3 permission; no approvals or auto-merge | Pass |
| III One agent file | No agent files added | Pass |
| IV Phases in sequence | Phase 3 feature, stacked on 027 (unmerged) as the coordinator directed | Pass |
| V Contract | No schema, table or interface change; `supabase/config.jsonc` (auth settings as code, spec 017) gains one redirect URL | Pass |
| VI Tests first | Unit tests for link parsing, return address, `finishReturn`, desktop rules and single instance before code; native smoke tests extended | Pass |
| VII Visual QA + recordings | Waiting notice on the sign-in panel: visual QA in light/dark/e-ink, recording incl. the waiting states (coordinator: no mockup round, minor UI) | Pass |
| VIII Content rules | No publisher content; Google consent never in a web view | Pass |
| IX Secrets | No secrets; the app link and client IDs are public | Pass |
| X Gates same everywhere | No gate changes beyond extending the existing native smoke scripts | Pass |

## Project Structure

### Documentation (this feature)

```text
specs/028-native-sign-in/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/app-link.md
├── checklists/requirements.md
├── visual-qa/report.json
└── tasks.md
```

### Source Code (repository root)

```text
apps/client/
├── src/native/appLink.ts          # NEW: scheme constant, parse/convert app links, platform detection
├── src/native/returnHandler.ts    # NEW: finishReturn (code exchange or error), dedupe
├── src/native/openOutside.ts      # NEW: open a URL in the in-app browser (phones) or system browser (desktop)
├── src/auth/supabase.ts           # flowType pkce + detectSessionInUrl off in shells
├── src/auth/google.ts             # return address per platform; skipBrowserRedirect + openOutside in shells
├── src/auth/useConnection.ts      # listens for app links / handles return on load; waiting + cancel
├── src/pages/useSignIn.ts         # 'browser' phase and cancel
├── android/app/src/main/AndroidManifest.xml   # VIEW intent filter for the scheme
├── ios/App/App/Info.plist                    # CFBundleURLTypes
└── native-tests/android-smoke.mjs, ios-smoke.sh  # open an app link, check the sign-in message
packages/ui/src/components/SignInPanel/        # 'browser' phase: waiting notice + Cancel
apps/desktop/src/
├── rules.ts                       # appLinkToAppUrl, findAppLink(argv)
├── shell.ts                       # single instance, protocol client, open-url/second-instance, initial URL
└── tests/smoke.spec.ts            # cold-start and second-instance app link
supabase/config.jsonc              # remotes.dev.auth.additional_redirect_urls + local redirect
```

**Structure Decision**: All client logic stays in `apps/client/src/native` and `src/auth`; the desktop shell only converts and forwards links (it never parses codes). The shared panel gains one phase.

## Complexity Tracking

No violations.
