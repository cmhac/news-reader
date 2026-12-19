# First big picture as a newsletter's card picture

## In short

Newsletter cards in the feed show a picture from the letter. This change makes the card use the first picture in the letter that is big enough to look good, instead of the largest picture in the file, and falls back to the largest when none is that big.

## What problem this solves

Some letters open with a good lead picture and then include a later picture that is simply a bigger file. The feed used the bigger one, so the card showed something from the middle of the letter instead of what the sender led with. Chris noticed it on the Buffett magazine newsletter, where the card showed the second picture.

## What changes

The app that reads the reader's Gmail still skips logos, banners, icons and tracking pixels. It now sets a minimum size for a picture to count (800 by 400 pixels and no wider than twice its height, so a wide banner never counts; well above today's 300 by 150, so a chosen picture looks sharp even as the wide lead picture on a phone) and picks the first picture in the letter that meets it, whatever the size of the pictures after it. If a letter has no picture that big, the app falls back to today's rule: the largest picture, with a small collage when several tie for largest, so letters that show a picture today keep one. Letters from the last 30 days are re-checked once, a few at a time by the regular background run, so they pick up the new rule; their old picture stays until the new choice is made.

## Where it fits

This amends the newsletter pictures feature ([044](../044-newsletter-featured-images/)). The feed card design, the grayscale look for read letters and the privacy rules for pictures stay as they are. No new screens.

## Status

Built Dec 19, 2026, in pull request 208 (waiting for review and merge; the re-check runs after the dev deploy)

## Links

- [Full specification](spec.md)
- [Implementation plan](plan.md)
- [Newsletter pictures in the feed](../044-newsletter-featured-images/)
