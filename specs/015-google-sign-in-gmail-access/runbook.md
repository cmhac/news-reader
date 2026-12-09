# Runbook: set up Google sign-in with Gmail access (dev)

Do these once for the dev environment. Every secret goes only into the settings page named in the step, never into the repository, a chat or a pull request. Each step ends with a way to confirm it worked. Names below are placeholders in angle brackets.

Dev facts: Supabase project `news-reader-dev` (ref `qsbqhqliqrcvonscupyd`), Vercel project `news-reader-dev`, sending domain `news-reader.chrishacker.io`.

## 1. Google Cloud project and consent screen

1. In the Google Cloud console create a project, for example `news-reader`.
2. APIs and Services > Library: enable the **Gmail API**.
3. APIs and Services > OAuth consent screen (Google Auth Platform): user type **External**. App name, support email and developer email as you like.
4. App domain: homepage `https://<dev app address>/`, privacy policy `https://<dev app address>/privacy`. Add the app's domain and `supabase.co` to authorized domains.
5. Scopes: add `openid`, `email`, `profile` and `https://www.googleapis.com/auth/gmail.readonly` (a restricted scope).
6. **Publish the app to Production** (leave it unverified). An External app left in **Testing** has refresh tokens that expire after 7 days, which breaks the worker. Production without verification shows readers an "unverified app" screen and is capped at 100 users in total; that is accepted for now.
7. Confirm: the consent screen page says publishing status **In production**.

## 2. Google OAuth client

1. APIs and Services > Credentials > Create credentials > OAuth client ID > **Web application**.
2. Authorized redirect URI: `https://qsbqhqliqrcvonscupyd.supabase.co/auth/v1/callback`.
3. Copy the client ID and client secret into the places in steps 3 and 6 only.
4. Confirm: `uv run google-access check` later reports "Google client: ready".

## 3. Supabase Auth (dev project)

Dashboard > Authentication.

1. Sign In / Providers > **Google**: enable, paste the client ID and secret.
2. Sign In / Providers: turn on **Allow manual linking** (lets a reader who signed in by email link connect a different Google address to the same account).
3. URL Configuration: Site URL `https://<dev app address>`. Redirect URLs: `https://<dev app address>/sign-in` and, for local work, `http://localhost:5173/sign-in`. Use the deployment's stable address from Vercel > Domains, **never a per-commit preview address**.
4. Confirm: `uv run google-access check` reports "Supabase Google provider: ready".

## 4. Resend sending (email link)

1. Resend: add the domain `news-reader.chrishacker.io`, add the DNS records Resend lists, and wait for it to show verified.
2. Create a Resend API key restricted to sending.
3. Supabase > Authentication > Emails > SMTP Settings: enable custom SMTP. Host `smtp.resend.com`, port `465`, username `resend`, password the Resend API key, sender address on `news-reader.chrishacker.io`.
4. Confirm: on the sign-in page ask for a link to your own address. It should arrive within 1 minute and open signed in.

## 5. Vercel (dev project)

Settings > Environment Variables, for the Production environment of `news-reader-dev`: `VITE_SUPABASE_URL` (the project URL) and `VITE_SUPABASE_PUBLISHABLE_KEY` (the publishable key). Both are public by design; the secret key never goes here. Redeploy.

Vercel login protection stays on: open the app in a browser where you are signed in to Vercel. Google does not need to fetch the homepage or privacy page while the app is unverified; revisit before public launch.

Confirm: `/sign-in` shows the Sign in with Google button, and `/` and `/privacy` load.

## 6. Render (worker)

On the Gmail worker's service set, by hand: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `POLLER_CONTACT`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.

## 7. Final check

Run `uv run google-access check` in a shell with those variables set. It prints `ready`, `missing` or `by hand` per piece. The by-hand lines are steps 1 (Production status), 3 (redirect addresses, manual linking) and 4 (email sending); confirm them as described above. Then sign in with Google on the dev app; one consent screen should cover sign-in and Gmail, and the page should show your Gmail address.

## If something is off

- Consent screen says Testing: step 1.6.
- Google does not return a refresh token: the app asks for offline access with forced consent, so check that the consent screen was shown. If you approved before, remove the app at myaccount.google.com/permissions and sign in again.
- Redirect mismatch error: the Supabase callback URI in step 2 or the redirect URLs in step 3 do not match the address you opened.
