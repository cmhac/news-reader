# Quickstart: Reading queue

## Automated

- Database: `supabase db reset --local && supabase test db supabase/tests/database/53_reading_queue.test.sql`
- App: `pnpm --filter @news-reader/client test`, then `pnpm --filter @news-reader/client exec playwright test tests/ui/reading-queue.spec.ts`

## By hand, in the sample app (`pnpm dev:web`)

1. On a phone-sized touch screen, swipe a card right. The strip turns solid past a third, and the message appears. The Pile is at the top of the feed.
2. Tap the Pile, choose Edit, drag the last item to the top, choose Done. Go back: the Pile shows the new first item.
3. Open the first item. When you return, it's gone from the queue and Undo brings it back.
4. `/feed?mode=eink`: press and hold a card, then Add to queue.

## After the merge, on a real iPhone and Android phone

- A swipe from the very edge of the screen still goes back.
- Queue something on one device and refresh the other.
