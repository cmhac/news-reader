# Quickstart: Improve the newsletter senders page

## Automated

```bash
pnpm gate contracts --check
pnpm --filter @news-reader/client test -- senders Senders
uv run pytest services/gmail/newsletters -q
pnpm gate migration-tests            # needs the local Supabase stack (cloud-thread recipe in memory)
PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm --filter @news-reader/client exec playwright test tests/ui/senders.spec.ts
pnpm gate snug
```

Expected: all pass; the senders UI spec covers 390 and 1280 px in light, dark and e-ink with axe and no side scroll, including the search states.

## By hand (dev, with Chris's Gmail connected)

1. After the next Gmail worker run, in Supabase: `select address, latest_message_id, latest_message_at from newsletter_senders where latest_message_id is not null limit 5;` shows references for senders that sent mail since the deploy.
2. Web: Sources › Newsletter senders, press "Open in Gmail" on a sender with a reference: a new tab opens that message in the connected account (also with a second Google account signed in first). On a sender without a reference: a `from:` search.
3. Desktop app: the same opens in the default browser.
4. Android and iPhone device builds: the browser view (or the Gmail app, if it takes the link) opens the message; closing it returns to the senders screen unchanged. Record which one opened on the PR.
5. Type part of a rejected sender's name: Rejected shows it with the match count; reload keeps `?q=`; Clear search restores the lists.
