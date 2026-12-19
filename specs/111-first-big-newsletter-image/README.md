# First big picture as a newsletter's card picture

## In short

Newsletter cards in the feed show one picture from the letter. This change makes the card use the first picture in the letter that is big enough to look good, instead of the largest picture in the file.

## What problem this solves

Some letters open with a good lead picture and then include a later picture that is simply a bigger file. The feed used the bigger one, so the card showed something from the middle of the letter instead of what the sender led with. Chris noticed it on the Buffett magazine newsletter, where the card showed the second picture.

## What changes

The app that reads the reader's Gmail still skips logos, banners, icons and tracking pixels. It now sets a minimum size for a picture to count (400 by 200 pixels, a little larger than today's, so a chosen picture looks sharp as both the small thumbnail and the wide lead picture) and picks the first picture in the letter that meets it, whatever the size of the pictures after it. Because the rule now picks a single picture by position, the small collage that used to appear when several pictures tied for biggest goes away. Letters from the last 30 days are re-checked once so they pick up the new rule.

## Where it fits

This amends the newsletter pictures feature ([044](../044-newsletter-featured-images/)). The feed card design, the grayscale look for read letters and the privacy rules for pictures stay as they are. No new screens.

## Status

Draft, waiting for Chris's approval

## Links

- [Full specification](spec.md)
- [Newsletter pictures in the feed](../044-newsletter-featured-images/)
