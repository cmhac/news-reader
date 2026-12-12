import type { FeedItemModel } from '../components/FeedItem/FeedItem';
import type { SignInPanelProps } from '../components/SignInPanel/SignInPanel';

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
  {
    name: 'The Washington Post',
    kindLabel: 'Outlet',
    kind: 'news' as const,
    checked: true,
    newCount: 4,
  },
  {
    name: 'The New York Times',
    kindLabel: 'Outlet',
    kind: 'news' as const,
    checked: true,
    newCount: 2,
  },
  {
    name: 'The Wall Street Journal',
    kindLabel: 'Outlet',
    kind: 'news' as const,
    checked: true,
    newCount: 0,
  },
  { name: 'NBC News', kindLabel: 'Outlet', kind: 'news' as const, checked: false, newCount: 1 },
  {
    name: 'Platformer',
    kindLabel: 'Newsletter',
    kind: 'newsletter' as const,
    checked: true,
    newCount: 1,
  },
  {
    name: 'Bluesky follows',
    kindLabel: 'Posts',
    kind: 'bluesky' as const,
    checked: true,
    newCount: 2,
  },
];

export const feed: FeedItemModel[] = [atlantic, post, platformer, bluesky, npr, wsj];

export const noop = (): void => {};

type SignInState = Pick<
  SignInPanelProps,
  | 'phase'
  | 'email'
  | 'invalid'
  | 'sentTo'
  | 'sentAgain'
  | 'message'
  | 'failure'
  | 'code'
  | 'codeInvalid'
  | 'codeFailure'
  | 'verifying'
>;

/** Every state of the sign-in block (spec 026), as the snapshot page shows them. */
export const signInStates: [string, SignInState][] = [
  ['Ready', { phase: 'idle', email: '' }],
  ['Opening Google', { phase: 'google', email: '' }],
  ['Waiting for the browser (app)', { phase: 'browser', email: '' }],
  ['Sending the link', { phase: 'sending', email: 'reader@example.com' }],
  ['Link sent', { phase: 'sent', email: 'reader@example.com', sentTo: 'reader@example.com' }],
  [
    'Sent again',
    { phase: 'sent', email: 'reader@example.com', sentTo: 'reader@example.com', sentAgain: true },
  ],
  // Spec 053: the code from the email.
  [
    'Code typed',
    { phase: 'sent', email: 'reader@example.com', sentTo: 'reader@example.com', code: '418 205' },
  ],
  [
    'Code not 6 digits',
    {
      phase: 'sent',
      email: 'reader@example.com',
      sentTo: 'reader@example.com',
      code: '4182',
      codeInvalid: true,
    },
  ],
  [
    'Signing in with the code',
    {
      phase: 'sent',
      email: 'reader@example.com',
      sentTo: 'reader@example.com',
      code: '418205',
      verifying: true,
    },
  ],
  [
    'Code did not work',
    {
      phase: 'sent',
      email: 'reader@example.com',
      sentTo: 'reader@example.com',
      code: '418205',
      codeFailure: 'That code didn’t work. Check it, or send a new email and use the newest code.',
    },
  ],
  ['Address not valid', { phase: 'idle', email: 'reader@example', invalid: true }],
  [
    'Not sent',
    {
      phase: 'failed',
      email: 'reader@example.com',
      failure: {
        title: 'The link was not sent.',
        body: 'Too many links were asked for. Wait a few minutes, then try again.',
      },
    },
  ],
  [
    'Back from an old link',
    {
      phase: 'idle',
      email: '',
      message: { title: 'That link is no longer valid.', body: 'Ask for a new one below.' },
    },
  ],
  [
    'Cancelled at Google',
    {
      phase: 'idle',
      email: '',
      message: {
        title: 'Sign-in did not complete.',
        body: 'Nothing changed. Try again when you are ready.',
      },
    },
  ],
  [
    'Very long address',
    {
      phase: 'sent',
      email: '',
      sentTo: `${'a'.repeat(48)}@${'b'.repeat(40)}.example.com`,
    },
  ],
];
