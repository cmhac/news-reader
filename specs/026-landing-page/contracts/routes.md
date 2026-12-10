# Contract: public routes

| Route | Public | Signed in | Content |
| --- | --- | --- | --- |
| `/` | yes | redirects to `/feed` (replace) | Landing: header (wordmark, Privacy policy), hero, sign-in block, example feed, How it works, footer |
| `/sign-in` | yes | redirects to `sessionStorage['nr.afterSignIn']` or `/feed` | Header, "Sign in" heading, sign-in block, footer (About News reader → `/`, Privacy policy) |
| `/privacy` | yes, never redirects | same | Header, back link to `/`, policy sections |

- Google and email-link returns land on `/sign-in` (unchanged `returnUrl`), which reads `error`/`error_code` from the query or hash (unchanged `readReturnError`).
- The `<title>` is "News reader" and `<meta name="description">` describes the app (index.html).
- `/` keeps a plain `<a href="/privacy">` (Google OAuth branding).
