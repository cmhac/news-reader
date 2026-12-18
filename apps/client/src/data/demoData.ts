import type { FeedEntry } from '@news-reader/contracts';

/**
 * Sample content for development builds with no backend (gates and recordings). Not real articles.
 * Logos are abstract placeholder pictures served by the dev server, not the outlets' real ones;
 * the last outlet has none, so it shows its initials (spec 038).
 */
export const DEMO_OUTLETS = [
  {
    id: 'demo-outlet-1',
    name: 'Chicago Tribune',
    host: 'chicagotribune.com',
    logo: '/demo/logo-1.svg',
  },
  { id: 'demo-outlet-2', name: 'Los Angeles Times', host: 'latimes.com', logo: '/demo/logo-2.svg' },
  { id: 'demo-outlet-3', name: 'Miami Herald', host: 'miamiherald.com', logo: '/demo/logo-3.svg' },
  { id: 'demo-outlet-4', name: 'Tampa Bay Times', host: 'tampabay.com', logo: '/demo/logo-4.svg' },
  { id: 'demo-outlet-5', name: 'The Washington Post', host: 'washingtonpost.com', logo: null },
] as const;

export const DEMO_SENDERS = [
  { id: 'demo-sender-1', name: 'Platformer' },
  { id: 'demo-sender-2', name: 'Money Stuff' },
] as const;

/** An empty, transparent 16:9 picture: the image area shows the mode's own image fill (hatched in e-ink). */
export const DEMO_IMAGE =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="16" height="9"%3E%3C/svg%3E';

const HEADLINES = [
  'Sample lead headline about a city story, set in the serif',
  'Sample headline for a second story with a thumbnail',
  'Sample story without an image keeps the same card, no empty box',
  'Sample headline about a council vote on bus lanes',
  'Sample story on a school board budget that runs two lines',
  'Sample headline about a stadium lease',
  'Sample story about a heat record at the airport',
  'Sample headline on a museum reopening',
];

/** A sample picture served by the dev server, so "Load images" has something real to load. */
const demoLetterHtml = (origin: string) => `<!doctype html><html><head><title>Sample</title>
<script>alert('never runs')</script></head>
<body>
<img src="${origin}/demo/newsletter-hero.svg" width="600" height="300" alt="Sample newsletter picture">
<img src="https://track.example.test/open.gif" width="1" height="1">
<p onclick="steal()">Sample newsletter text, shown from the email's cleaned HTML. Scripts never run here.</p>
<p>A link inside the email, <a href="https://example.com/thread">read the full thread</a>, opens in your browser, the same way as a news story.</p>
</body></html>`;

/**
 * Featured pictures for Money Stuff letters (spec 044; every approved sender's letters can have them, spec 081):
 * one picture, then a collage of 2, then 3, then none. Abstract shapes served by the dev server.
 */
const demoFeatured = (origin: string, letter: number): FeedEntry['featured_images'] => {
  const count = ({ 2: 1, 4: 2, 6: 3 } as Record<number, number>)[letter] ?? 0;
  if (!count) return null;
  return Array.from({ length: count }, (_, n) => ({
    url: `${origin}/demo/featured-${n + 1}.svg`,
    storage_path: null,
    width: 1200,
    height: 600,
  })) as FeedEntry['featured_images'];
};

/** Sample newsletters the sample reader saved, and how long ago (spec 100), latest saved first. */
export const DEMO_SAVED: readonly { id: string; minutesAgo: number }[] = [
  { id: 'demo-letter-4', minutesAgo: 20 },
  { id: 'demo-letter-7', minutesAgo: 180 },
  { id: 'demo-letter-3', minutesAgo: 26 * 60 },
];

/** Builds the sample feed relative to `now`: 40 entries over two days, the first five read state mixed. */
export function demoEntries(
  now: Date,
  /** Where the sample picture is served; tests outside a browser pass the dev server. */
  origin: string = window.location.origin,
): { entries: FeedEntry[]; bodies: Record<string, string> } {
  const entries: FeedEntry[] = [];
  const bodies: Record<string, string> = {};
  let letters = 0;
  for (let i = 0; i < 40; i += 1) {
    const time = new Date(now.getTime() - (19 + i * 41) * 60_000).toISOString();
    const read = i >= 4 && i % 3 === 0;
    if (i % 5 === 2) {
      letters += 1;
      const sender = DEMO_SENDERS[letters % 2 === 1 ? 0 : 1];
      const id = `demo-letter-${letters}`;
      bodies[id] = demoLetterHtml(origin);
      entries.push({
        id,
        feed_time: time,
        is_read: read,
        read_at: read ? time : null,
        source_id: null,
        sender_id: sender.id,
        source_name: sender.name,
        source_kind: 'newsletter',
        hidden: false,
        featured_images: sender.id === DEMO_SENDERS[1].id ? demoFeatured(origin, letters) : null,
        item: {
          id,
          platform: 'newsletter',
          external_id: id,
          url: `https://mail.google.com/mail/u/0/#all/${id}`,
          title:
            letters === 1 ? 'Sample newsletter subject line' : `Sample newsletter issue ${letters}`,
          description: 'The first line of the email, as a one-line preview.',
          first_seen_at: time,
          feed_time: time,
          owner_id: 'demo-reader',
          sender_id: sender.id,
        },
      });
      continue;
    }
    const outlet = DEMO_OUTLETS[i % DEMO_OUTLETS.length] as (typeof DEMO_OUTLETS)[number];
    const id = `demo-news-${i + 1}`;
    entries.push({
      id,
      feed_time: time,
      is_read: read,
      read_at: read ? time : null,
      source_id: outlet.id,
      sender_id: null,
      source_name: outlet.name,
      source_kind: 'outlet',
      source_avatar_url: outlet.logo,
      hidden: false,
      item: {
        id,
        platform: 'news',
        external_id: id,
        url: `https://www.${outlet.host}/sample/${i + 1}`,
        title: HEADLINES[i % HEADLINES.length] as string,
        description:
          i % 4 === 0 ? "A one-line subhead from the outlet's link card sits here." : null,
        image_url: i % 4 === 2 ? null : DEMO_IMAGE,
        first_seen_at: time,
        feed_time: time,
        source_id: outlet.id,
      },
    });
  }
  return { entries, bodies };
}
