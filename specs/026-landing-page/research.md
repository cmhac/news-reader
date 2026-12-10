# Research: Landing page and sign-in

## R1. Google button

- **Decision**: A custom `GoogleButton` that follows Google's [Sign in with Google branding guidelines](https://developers.google.com/identity/branding-guidelines) (read Dec 10, 2026): text "Continue with Google"; the standard full-colour "G" (four-colour SVG) on a white background; Google's light theme (fill `#FFFFFF`, stroke `#747775`, text `#1F1F1F`) in light mode and e-ink, dark theme (fill `#131314`, stroke `#8E918F`, text `#E3E3E3`) in dark mode; the logo keeps its proportions. The values live in one constants file (`google.ts`) that the raw-value guard allows by name, so tokens stay the rule everywhere else.
- **Rationale**: The coordinator chose to follow Google's rules (clarify Q1). The flow stays Supabase's OAuth redirect (spec 015), so Google's own rendered button (Google Identity Services) is not used: it would need the GIS script and a different token flow.
- **Alternatives**: GIS-rendered button (new script, different flow, cannot be styled for e-ink); our ink button with a monochrome "G" (not allowed by the guidelines).

## R2. Google button font

- **Decision**: `@fontsource/google-sans-flex` 5.3.5, weight 500 only, bundled like the other fonts (no request to Google Fonts at run time).
- **Rationale**: The guidelines name Google Sans Medium for the button. Google released Google Sans Flex on Google Fonts under the SIL Open Font License on Nov 18, 2025 ([9to5Google](https://9to5google.com/2025/11/18/google-sans-flex-font-available/), [Android Authority](https://www.androidauthority.com/google-sans-flex-free-3617034/)), and Fontsource publishes it (npm `@fontsource/google-sans-flex`, 5.3.5 on Dec 10).
- **Alternatives**: Roboto (older guideline font), our Schibsted Grotesk (not Google's).

## R3. Sign-in states and busy handling

- **Decision**: `useConnection` keeps owning the session; `signInWithGoogle` and `sendLink` now return promises. A new `useSignIn` hook in the client holds the field value, a format check (`input.checkValidity()` semantics via a simple pattern: something@something.tld), `phase` (`idle | google | sending | sent | failed`), the sent address and a send count ("Send again" shows "A new link was sent"). `SignInPanel` renders from these props only.
- **Rationale**: Busy states need to know when a call ends; the return value is the least invasive way. Keeping the logic out of `packages/ui` keeps the component testable as pure markup.
- **Alternatives**: Adding `sending` flags to `ConnectionState` (touches the demo reader and Settings tests that the parallel thread owns).

## R4. Plain-words reasons for a failed link

- **Decision**: `sendMagicLink` maps Supabase auth errors: status 429 or code `over_email_send_rate_limit` → "Too many links were asked for. Wait a few minutes, then try again."; a fetch failure (`AuthRetryableFetchError` with status 0, as thrown by auth-js 2.120.0 `lib/fetch.js` when the request never reaches the server) → "No connection. Check your internet and try again."; `email_address_invalid` (Supabase: example and test domains are not supported) → "That address can't receive sign-in links. Try another address."; anything else → the current generic message.
- **Rationale**: FR-015. Supabase's auth error codes are documented in its [Auth error codes](https://supabase.com/docs/guides/auth/debugging/error-codes) page (`over_email_send_rate_limit`, `email_address_invalid`).
- **Alternatives**: One generic message (fails FR-015).

## R5. No flash for signed-in readers

- **Decision**: While `reader.loading`, `/` renders only the ground (`<main aria-busy="true">`); signed in → `<Navigate to="/feed" replace>`; signed out → landing. In the demo backend (development builds with no backend) the sample reader is signed in, so `/` stays on the landing page there, like `/sign-in` does today, for the gates and recordings.
- **Rationale**: FR-007; the session check reads local storage and ends quickly.

## R6. Example feed

- **Decision**: `ExampleFeed` renders four `FeedItem`s from fixed fixtures (The Example Gazette, Sampletown Herald, The Sample Letter), inside a `<figure>` with a caption "Example: sample items, not real stories". The item list is `inert` (not focusable, not announced item by item); the figure's caption and a visually hidden summary describe it. No images (`image` with no `src` draws the placeholder).
- **Rationale**: FR-005 and clarify Q3; inert avoids buttons that do nothing.

## R7. Gates and recordings

- **Decision**: `KEY_ROUTES` gains `/` and `/privacy` (with `/sign-in` already there); `SNAPSHOT_ROUTES` gains `/__ui/sign-in`, which shows every `SignInPanel` state. Record with `pnpm record:ui / /sign-in /privacy /__ui/sign-in` (light, dark, e-ink at 390 and 1280).
- **Rationale**: FR-028; the snapshot page is the only way recordings can show the sent and error states.

## R8. Styles

- **Decision**: A new `apps/client/src/pages/public.css` for the three pages; `app.css` is not edited except to remove nothing (the existing `.nr-signin` rules are deleted from it only if no other screen uses them). `bare.css`, `Page.tsx` and `Home.tsx` are deleted.
- **Rationale**: Parallel UI threads edit `app.css`; a separate file avoids conflicts.
