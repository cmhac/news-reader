# Newsletter pictures in the feed

## In short

Newsletter cards in the feed show the letter's main picture, the way news articles already show theirs. When a letter has two or three equally big pictures, the card shows them together as a small collage.

## What problem this solves

In the feed, every newsletter looks the same: a sender's initials, a subject line and a short excerpt. News articles have pictures, so newsletters are harder to spot and to tell apart. Most newsletters do have a main photo or illustration; the app just never showed it outside the letter itself.

## What changes

When a newsletter arrives, the app that reads the reader's Gmail measures the pictures in it and picks the biggest real picture, skipping logos, banners, icons and the invisible one-pixel images senders use to track opens. The feed card then shows that picture the same way news pictures appear: large across the top when the letter is the first item in the feed, a small square beside the headline everywhere else. Pictures that live on the sender's own web server are only ever fetched for senders the reader has told the app to always load pictures from, so a reader who keeps pictures off gets exactly the feed they have today. Turning that setting off removes the pictures from the feed; turning it on brings them back for the last 30 days of letters. Read letters show their picture in gray, like read news.

## Where it fits

This sits between the Gmail newsletter import ([016](../016-gmail-newsletter-ingest/), [040](../040-gmail-labels-sync/)) and the feed's look ([023](../023-client-feed/), [038](../038-feed-item-colors/)). It follows the picture rules of the reading view ([025](../025-newsletter-screens/)). It runs alongside a parallel feature (043) that changes the feed's order and hiding.

## Status

Approved Dec 11, 2026, and built: the Gmail worker measures and picks pictures (with a 30-day catch-up), and the feed shows them. In review in pull request 79. The worker must run once against dev after merge to fill real pictures. Spec 081 (Dec 15, 2026) later removed the per-sender off switch, so every approved sender's letters now get featured pictures. Spec 111 (Dec 19, 2026) changed which picture is chosen: the first picture that is at least 800 by 400 pixels, falling back to the largest as described here when none is that big.

## Links

- [Full specification](spec.md)
- [Mockups](design/)
- [Feed item colors and logos](../038-feed-item-colors/)
- [Newsletter screens](../025-newsletter-screens/)
