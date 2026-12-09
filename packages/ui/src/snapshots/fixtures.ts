import type { FeedItemModel } from '../components/FeedItem/FeedItem';

/** Realistic sample content for snapshot pages. Headlines are samples, not real articles. */
export const atlantic: FeedItemModel = {
  kind: 'article',
  read: false,
  time: '2:41p',
  source: 'The Atlantic',
  readMinutes: 9,
  headline: 'The long afternoon of the county fair, in one parking lot',
  dek: 'A photographer followed one row of pickup trucks for nine days.',
  image: { alt: 'Pickup trucks parked in rows at a county fair' },
  variant: 'lead',
};

export const post: FeedItemModel = {
  kind: 'article',
  read: false,
  time: '2:32p',
  source: 'The Washington Post',
  readMinutes: 4,
  headline: 'City council delays vote on bus lanes until after the holiday',
  image: { alt: 'A city bus in traffic' },
  variant: 'compact',
};

export const platformer: FeedItemModel = {
  kind: 'newsletter',
  read: false,
  time: '2:10p',
  source: 'Platformer',
  headline: 'Why every app wants to be your inbox',
  dek: 'A short note on what changed this week, and what is worth reading before Friday.',
};

export const bluesky: FeedItemModel = {
  kind: 'bluesky',
  read: false,
  time: '1:58p',
  source: 'Bluesky',
  handle: '@reporter.bsky.social',
  headline:
    'New data is up. The county posts it on Tuesdays, so I pulled six years into one sheet.',
  link: { host: 'nbcnews.com', title: 'Eviction filings, month by month' },
};

export const npr: FeedItemModel = {
  kind: 'article',
  read: true,
  time: '1:20p',
  source: 'NPR',
  readMinutes: 5,
  headline: 'Schools weigh phone bans as the semester ends',
  image: { alt: 'A classroom' },
  variant: 'compact',
};

export const wsj: FeedItemModel = {
  kind: 'article',
  read: true,
  time: '11:52a',
  source: 'The Wall Street Journal',
  readMinutes: 6,
  headline: 'A quiet fix for the way airlines count delays',
  variant: 'compact',
};

export const longOne: FeedItemModel = {
  kind: 'article',
  read: false,
  time: '10:05a',
  source: 'The Chronicle of Higher Education and Regional Affairs Quarterly',
  readMinutes: 12,
  headline:
    'An extraordinarily long headline that keeps going well past the width of a phone screen so wrapping can be checked',
  variant: 'compact',
};

export const rtl: FeedItemModel = {
  kind: 'newsletter',
  read: false,
  time: '9:30a',
  source: 'نشرة الصباح',
  headline: 'ما الذي تغيّر هذا الأسبوع وماذا يستحق القراءة قبل يوم الجمعة',
  dek: 'ملاحظة قصيرة عن أهم التطورات.',
};

export const sources = [
  { name: 'The Washington Post', kindLabel: 'Outlet', checked: true, newCount: 4 },
  { name: 'The New York Times', kindLabel: 'Outlet', checked: true, newCount: 2 },
  { name: 'The Wall Street Journal', kindLabel: 'Outlet', checked: true, newCount: 0 },
  { name: 'NBC News', kindLabel: 'Outlet', checked: false, newCount: 1 },
  { name: 'Platformer', kindLabel: 'Newsletter', checked: true, newCount: 1 },
  { name: 'Bluesky follows', kindLabel: 'Posts', checked: true, newCount: 2 },
];

export const feed: FeedItemModel[] = [atlantic, post, platformer, bluesky, npr, wsj];

export const noop = (): void => {};
