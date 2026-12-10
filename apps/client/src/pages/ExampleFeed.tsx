import { FeedItem, type FeedItemModel } from '@news-reader/ui';

/** The example is inert: opening an item does nothing. */
export const ignore = (): void => undefined;

/** Invented items from clearly fictional outlets (spec 026 FR-005): never real reporting. */
export const EXAMPLE_ITEMS: FeedItemModel[] = [
  {
    kind: 'article',
    read: false,
    time: '2:41p',
    source: 'The Example Gazette',
    headline: 'City council approves the new waterfront bike lanes',
    dek: 'The outlet’s own subhead from its link card sits here.',
    variant: 'compact',
    image: { alt: 'Example picture' },
  },
  {
    kind: 'newsletter',
    read: false,
    time: '2:10p',
    source: 'The Sample Letter',
    headline: 'Five things worth reading this Saturday',
    dek: 'The first line of the email, as a one-line preview.',
  },
  {
    kind: 'bluesky',
    read: false,
    time: '1:58p',
    source: 'Sampletown Herald',
    headline: 'Polls close at 8 p.m. tonight. Live results on our site as they come in.',
  },
  {
    kind: 'article',
    read: true,
    time: '11:52a',
    source: 'Sampletown Herald',
    headline: 'A read story keeps its size and place, without the emphasis',
    variant: 'compact',
    image: { alt: 'Example picture' },
  },
];

/** A picture of the feed, drawn with the real item shapes. Not interactive. */
export function ExampleFeed() {
  return (
    <figure className="nr-example" aria-labelledby="nr-example-caption">
      <div className="nr-example__head">
        <span className="nr-example__title" aria-hidden="true">
          Feed
        </span>
        <span className="nr-example__tag" aria-hidden="true">
          Example
        </span>
      </div>
      <figcaption id="nr-example-caption" className="nr-example__caption">
        Example feed: 3 unread, sample items, not real stories. A news story, a newsletter and a
        Bluesky post, newest first.
      </figcaption>
      <div className="nr-example__items" inert>
        {EXAMPLE_ITEMS.map((item) => (
          <FeedItem key={item.headline} {...item} onOpen={ignore} />
        ))}
      </div>
    </figure>
  );
}
