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

/** Topic codes per sample headline (spec 113): main path, then an optional second path. */
const HEADLINE_TOPICS: readonly (readonly string[])[] = [
  ['11000000', '20000593', '20000612'],
  ['13000000', '20001298'],
  ['14000000', '20000780'],
  ['11000000', '20000593', '20000621'],
  ['05000000', '20000400'],
  ['15000000', '20001124', 'facet:sport-level:pro'],
  ['17000000', '20001130', '06000000', '20000418'],
  ['01000000', '20000038'],
];
const LETTER_TOPICS: readonly (readonly string[])[] = [
  ['04000000'],
  ['10000000', 'x:things_to_do'],
  ['10000000', '20000011', '04000000'],
];

/** The sample topic tree: the top level and the narrower topics the sample items use. */
export const DEMO_TOPICS: readonly { code: string; parent: string | null; name: string }[] = [
  { code: '01000000', parent: null, name: 'Arts and culture' },
  { code: '04000000', parent: null, name: 'Business' },
  { code: '05000000', parent: null, name: 'Education' },
  { code: '06000000', parent: null, name: 'Environment' },
  { code: '10000000', parent: null, name: 'Lifestyle' },
  { code: '11000000', parent: null, name: 'Politics' },
  { code: '13000000', parent: null, name: 'Science and tech' },
  { code: '14000000', parent: null, name: 'Society' },
  { code: '15000000', parent: null, name: 'Sport' },
  { code: '17000000', parent: null, name: 'Weather' },
  { code: '20000038', parent: '01000000', name: 'Culture' },
  { code: '20000418', parent: '06000000', name: 'Climate change' },
  { code: '20000780', parent: '14000000', name: 'Family' },
  { code: '20001298', parent: '13000000', name: 'Artificial intelligence' },
  { code: '20000612', parent: '20000593', name: 'Local authority' },
  { code: '20000400', parent: '05000000', name: 'School' },
  { code: '20000011', parent: '10000000', name: 'Fashion' },
  { code: 'x:things_to_do', parent: '10000000', name: 'Things to do' },
  { code: '20000593', parent: '11000000', name: 'Government' },
  { code: '20000621', parent: '20000593', name: 'Government policy' },
  { code: '20001124', parent: '15000000', name: 'Sport industry' },
  { code: '20001130', parent: '17000000', name: 'Weather statistic' },
];

/** The sample story group (spec 113): three outlets on the council vote, the newest leads. */
export const DEMO_STORY = 'demo-story-1';
/**
 * The sample reader's newsletter section on the sample story (FR-028), and the section of each
 * sample newsletter that carries its topics (FR-019): the second paragraph of the sample letter.
 */
export const DEMO_LETTER_ANCHOR = 'A link inside the email';
export const DEMO_STORY_LETTER = 'demo-letter-1';
const DEMO_STORY_ITEMS = ['demo-news-4', 'demo-news-7', 'demo-news-11'];
const STORY_TITLES = [
  'Sample headline about a council vote on bus lanes',
  'Council approves bus lanes after a long sample debate',
  'Sample story: bus lanes pass the council, riders react',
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
        topics: [
          ...(LETTER_TOPICS[letters % LETTER_TOPICS.length] as readonly string[]),
          // One topic with an unread newsletter, an earlier one and articles (spec 139).
          ...(letters === 2 || letters === 3 ? ['20001298'] : []),
        ],
        story_group_id: null,
        story_others: 0,
        story_folded: false,
      });
      continue;
    }
    const outlet = DEMO_OUTLETS[i % DEMO_OUTLETS.length] as (typeof DEMO_OUTLETS)[number];
    const id = `demo-news-${i + 1}`;
    const story = DEMO_STORY_ITEMS.indexOf(id);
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
        title: (story >= 0 ? STORY_TITLES[story] : HEADLINES[i % HEADLINES.length]) as string,
        description:
          i % 4 === 0 ? "A one-line subhead from the outlet's link card sits here." : null,
        image_url: i % 4 === 2 ? null : DEMO_IMAGE,
        first_seen_at: time,
        feed_time: time,
        source_id: outlet.id,
      },
      topics: [
        ...(HEADLINE_TOPICS[story >= 0 ? 3 : i % HEADLINE_TOPICS.length] as readonly string[]),
      ],
      story_group_id: story >= 0 ? DEMO_STORY : null,
      story_others: story >= 0 ? DEMO_STORY_ITEMS.length - 1 : 0,
      story_folded: story > 0,
    });
  }
  return { entries, bodies };
}

/** Outlets on the sample trend cards that no sample reader follows (spec 141). */
const TREND_OUTLETS = [
  { id: 'demo-outlet-6', name: 'Houston Chronicle', host: 'houstonchronicle.com' },
  { id: 'demo-outlet-7', name: 'The Seattle Times', host: 'seattletimes.com' },
  { id: 'demo-outlet-8', name: 'The Denver Post', host: 'denverpost.com' },
] as const;

const LAUNCH = ['13000000', '20001298'];
const COUNCIL = ['11000000', '20000593', '20000612'];
const MUSEUM = ['01000000', '20000038'];

/**
 * What is trending in the sample app, newest first: one for Latest that 7 outlets cover, one with 3
 * articles and one with 2 for the topic sections. `items` that aren't in the sample feed are from
 * outlets the reader doesn't follow: minutes ago, then the headline.
 */
export const DEMO_TRENDS: readonly {
  id: string;
  name: string;
  topics: readonly string[];
  feed: readonly string[];
  others: readonly (readonly [number, string])[];
}[] = [
  {
    id: 'demo-trend-1',
    name: 'Sample Moon Launch',
    topics: LAUNCH,
    feed: ['demo-news-2', 'demo-news-10', 'demo-news-16', 'demo-news-9'],
    others: [
      [25, 'Sample rocket lifts off after two delays and a long wait'],
      [48, 'What the sample launch means for the next crewed flight'],
      [95, 'Crowds fill the beaches to watch a sample rocket launch'],
      [130, 'Sample explainer: how a rocket gets to the Moon'],
      [180, 'Weather clears for the sample launch window'],
    ],
  },
  {
    id: 'demo-trend-2',
    name: 'Bus Lane Vote',
    topics: COUNCIL,
    feed: DEMO_STORY_ITEMS,
    others: [[210, 'Sample analysis: what bus lanes did for travel times elsewhere']],
  },
  {
    id: 'demo-trend-3',
    name: 'Museum Reopening',
    topics: MUSEUM,
    feed: ['demo-news-24'],
    others: [[600, 'Sample museum opens its doors after four years']],
  },
];

/** The sample trends' articles from outlets the reader doesn't follow, and each trend's article ids. */
export function demoTrendEntries(now: Date): { entries: FeedEntry[]; items: string[][] } {
  const entries: FeedEntry[] = [];
  const items = DEMO_TRENDS.map((trend) => [
    ...trend.feed,
    ...trend.others.map(([minutes, title], n) => {
      const outlet = TREND_OUTLETS[n % TREND_OUTLETS.length] as (typeof TREND_OUTLETS)[number];
      const id = `${trend.id}-${n + 1}`;
      const time = new Date(now.getTime() - minutes * 60_000).toISOString();
      entries.push({
        id,
        feed_time: time,
        is_read: false,
        read_at: null,
        source_id: outlet.id,
        sender_id: null,
        source_name: outlet.name,
        source_kind: 'outlet',
        source_avatar_url: null,
        hidden: true,
        item: {
          id,
          platform: 'news',
          external_id: id,
          url: `https://www.${outlet.host}/sample/${id}`,
          title,
          description: null,
          image_url: n === 1 ? null : DEMO_IMAGE,
          first_seen_at: time,
          feed_time: time,
          source_id: outlet.id,
        },
        topics: [...trend.topics],
        story_group_id: null,
        story_others: 0,
        story_folded: false,
      });
      return id;
    }),
  ]);
  return { entries, items };
}
