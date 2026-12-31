# Quickstart: Link previews for shared newsletter links

Checks, run from the repository root.

1. Unit tests: `pnpm --filter client test -- sharedPreview` (card text, escaping, shortening, rewrite, handler fallbacks).
2. Database test: `supabase test db` against the local stack (new function: live link, off link, malformed token, address in subject, address in picture, private-copy picture).
3. After the pull request merges and the dev deploy finishes: with a live share link from a throwaway test newsletter, run `curl -s <link> | grep -E 'og:|<title>'` and expect the newsletter's name, subject and picture. For a made-up 64-character address expect only the app's own title and no `og:` tags.
4. Send the live link in a text to a phone and confirm the card shows the title and picture (SC-005).
