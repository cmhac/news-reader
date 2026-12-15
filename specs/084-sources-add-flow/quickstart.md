# Quickstart: Sources shows followed outlets, with an Add new sources flow

## Run

```bash
pnpm dev:web          # http://localhost:5173
```

Sample app (no account): `/sources?demo=reader` (some outlets not followed), `/sources` (demo default).

## Check by hand

1. `/sources?demo=reader`: only followed outlets are listed, alphabetically, then "Add new sources". No "Request an outlet" here.
2. Phone width (390 px, touch emulation): swipe a row left, tap Stop following: the row leaves and an Undo bar shows; Undo puts it back.
3. Desktop width: the row's ⋯ opens Open its stories / Stop following.
4. Add new sources → Discover: cards for unfollowed outlets with two headlines each; search "tamp" leaves Tampa Bay Times; search "zzz" shows the no-match result with Request an outlet (name pre-filled).
5. Follow on a card → Following; back on Sources the outlet is listed; the feed shows its stories.
6. See recent stories → preview with stories and a Follow bar; Follow → Following.
7. Light, dark, e-ink (Settings › Display) at 320, 390 and 1280 px.

## Automated

```bash
pnpm --filter @news-reader/client test           # unit
pnpm --filter @news-reader/client exec playwright test tests/ui/sources-followed.spec.ts tests/ui/sources-discover.spec.ts
pnpm gate snug
```

## On dev (after merge)

Sign in, open Sources, stop following and re-follow an outlet; confirm the feed changes.
