# Quickstart

## Automated

- `supabase db reset --local && supabase test db`
- `pnpm --filter @news-reader/client test`
- `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm --filter @news-reader/client exec playwright test letter-finish feed-pin-leave letter-place --trace off`

## By hand, on dev, after merging

1. Open a long newsletter on the phone, read half and go back. It is still unread and pinned.
2. Switch to another app for a few minutes, return and open it. It opens where you stopped.
3. Read past 80%. Go back: it shows as read and stays for 2 minutes of the feed on screen.
4. Read an article for a minute during that time. The newsletter is still there when you return.
5. Finish one and choose Mark unread, then scroll. It stays unread.
