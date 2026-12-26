# Quickstart: checking the topic bar

## Sample app

1. `pnpm dev:web`, then open `http://localhost:5173/feed`. The bar shows All, the sample busy and common topics, main topics and Edit topics.
2. Tap each tab. The tabs never move.
3. Open a busy topic. The line under the heading says it is busier than usual. Tap Follow. The tab moves to the front without the arrow.
4. Open Edit topics. Search, follow, drag a row, move one with the arrow keys, and tap a name to open that topic.
5. `http://localhost:5173/setup?demo=onboarding`: step 3 offers topics, none ticked. Continue without ticking.
6. Repeat with `&mode=dark` and `&mode=eink`.

## Database

`supabase db reset --local && supabase test db`. The rules are in `44_follow_topics_bar.test.sql`.

## After the merge, on dev

1. Open the app. The bar loads in under a second.
2. Follow two topics on the phone and reload on a computer. They are there in the same order.
3. Over the first four weeks, compare each busy topic with its headlines (SC-007). The limits are named at the top of `open_topic_bar()`; changing one is a small migration.
