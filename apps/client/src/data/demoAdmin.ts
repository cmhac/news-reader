import {
  AdminError,
  explainAdmin,
  type AdminAccount,
  type AdminApi,
  type AdminOutlet,
  type AdminUser,
  type WorkerError,
  type Run,
  type RunAccount,
} from './adminApi';
import { activityOf, blueskyDirectory, DirectoryError, normalize, type Identity } from './bluesky';
import { demoRegistry } from './demoRegistry';
import { demoTrendsAdmin } from './demoTrendsAdmin';
import { demoInvitationsApi } from './invitations';

const iso = (now: Date, minutesAgo: number) =>
  new Date(now.getTime() - minutesAgo * 60_000).toISOString();

/** A sample Bluesky account: what lookUp returns, plus what search and the profile show. */
export interface DemoHandle extends Omit<Identity, 'evidence'> {
  /** How many of the last 50 posts carry a link card. */
  cards: number;
  /** Where its cards link, when not to its own site (spec 123). */
  linkTo?: (n: number) => string;
  bio?: string;
  followers?: number;
  /** Bluesky's verification object, as the public API returns it (spec 106). */
  verification?: Record<string, unknown>;
}

const BY_BLUESKY = {
  issuer: 'did:plc:z72i7hdynmk6r22z27h6tvur',
  issuerDisplayName: 'Bluesky',
  issuerHandle: 'bsky.app',
  isValid: true,
  createdAt: '2025-04-21T10:46:45.929Z',
};

/** Handles the sample directory knows, in the order its search lists them (spec 078, 106). */
export const DEMO_HANDLES: Record<string, DemoHandle> = {
  'houstonchronicle.com': {
    handle: 'houstonchronicle.com',
    did: 'did:plc:demohouston',
    displayName: 'Houston Chronicle',
    avatar: null,
    verified: false,
    cards: 38,
    bio: 'News, sports and weather for Houston and Texas.',
    followers: 48200,
  },
  'heraldsports.bsky.social': {
    handle: 'heraldsports.bsky.social',
    did: 'did:plc:demoheraldsports',
    displayName: 'Herald Sports',
    avatar: null,
    verified: false,
    cards: 0,
    followers: 310,
  },
  'chicagotribune.com': {
    handle: 'chicagotribune.com',
    did: 'did:plc:demochicago',
    displayName: 'Chicago Tribune',
    avatar: null,
    verified: false,
    cards: 41,
    followers: 61500,
  },
  'tampabay.com': {
    handle: 'tampabay.com',
    did: 'did:plc:acc-4',
    displayName: 'Tampa Bay Times',
    avatar: null,
    verified: false,
    cards: 30,
    bio: 'Florida’s best newspaper.',
    followers: 22900,
  },
  'bostonglobe.com': {
    handle: 'bostonglobe.com',
    did: 'did:plc:demoglobe',
    displayName: 'The Boston Globe',
    avatar: null,
    verified: true,
    cards: 40,
    bio: 'Breaking news, analysis and investigations from Boston and New England.',
    followers: 312000,
    verification: {
      verifiedStatus: 'valid',
      trustedVerifierStatus: 'valid',
      verifications: [BY_BLUESKY],
    },
  },
  'globesports.bsky.social': {
    handle: 'globesports.bsky.social',
    did: 'did:plc:demoglobesports',
    displayName: 'Boston Globe Sports',
    avatar: null,
    verified: true,
    cards: 25,
    bio: 'Sports coverage from The Boston Globe.',
    followers: 21400,
    verification: {
      verifiedStatus: 'valid',
      trustedVerifierStatus: 'none',
      verifications: [
        {
          issuer: 'did:plc:demoglobe',
          issuerDisplayName: 'The Boston Globe',
          issuerHandle: 'bostonglobe.com',
          isValid: true,
          createdAt: '2025-06-02T14:20:00.000Z',
        },
      ],
    },
  },
  'bostonglobenews.bsky.social': {
    handle: 'bostonglobenews.bsky.social',
    did: 'did:plc:demoglobenews',
    displayName: 'Boston Globe News',
    avatar: null,
    verified: false,
    cards: 2,
    bio: 'Unofficial. Reposting the Globe’s headlines.',
    followers: 140,
  },
  'theathletic.com': {
    handle: 'theathletic.com',
    did: 'did:plc:demoathletic',
    displayName: 'The Athletic',
    avatar: null,
    verified: false,
    cards: 4,
    bio: 'Sports journalism from The New York Times.',
    followers: 404000,
    verification: {
      verifiedStatus: 'invalid',
      trustedVerifierStatus: 'valid',
      verifications: [{ ...BY_BLUESKY, isValid: false }],
    },
  },
};

// Accounts whose links aren't to their handle's site (specs 123 and 124): one uses a short-link
// service News reader doesn't know, one recommends other publications' stories, and one publishes
// on a second domain.
DEMO_HANDLES['grist.org'] = {
  handle: 'grist.org',
  did: 'did:plc:demogrist',
  displayName: 'Grist',
  avatar: null,
  verified: false,
  cards: 40,
  linkTo: (n) => (n < 38 ? `https://dlvr.it/TPx${n}` : `https://grist.org/climate/story-${n}`),
  bio: 'Climate, justice and solutions.',
  followers: 96400,
};
DEMO_HANDLES['longreads.com'] = {
  handle: 'longreads.com',
  did: 'did:plc:demolongreads',
  displayName: 'Longreads',
  avatar: null,
  verified: false,
  cards: 40,
  linkTo: (n) =>
    n < 6
      ? `https://www.newyorker.com/magazine/story-${n}`
      : `https://www.magazine-${n % 34}.example/2026/story-${n}`,
  bio: 'The best longform stories on the web.',
  followers: 58100,
};
DEMO_HANDLES['thebaltimorebanner.com'] = {
  handle: 'thebaltimorebanner.com',
  did: 'did:plc:demobanner',
  displayName: 'The Baltimore Banner',
  avatar: null,
  verified: false,
  cards: 40,
  linkTo: (n) => `https://www.thebanner.com/${n % 2 ? 'politics' : 'culture'}/story-${n}`,
  bio: 'News for Baltimore and Maryland.',
  followers: 41200,
};

// Thirty small accounts, so a search fills more than one page.
for (let n = 1; n <= 30; n += 1) {
  const handle = `localnews${n}.bsky.social`;
  DEMO_HANDLES[handle] = {
    handle,
    did: `did:plc:demolocal${n}`,
    displayName: `Local News ${n}`,
    avatar: null,
    verified: false,
    cards: n % 6,
    followers: n * 37,
  };
}

const HEADLINES = [
  'City council approves flood plan',
  'What the new toll lanes will cost you',
  'Astros trade talks heat up',
];

const actorOf = (h: DemoHandle) => ({
  did: h.did,
  handle: h.handle,
  displayName: h.displayName,
  ...(h.bio ? { description: h.bio } : {}),
  ...(h.verification ? { verification: h.verification } : {}),
});

const hostOf = (h: DemoHandle | undefined) =>
  h && !h.handle.endsWith('.bsky.social') ? h.handle : 'example.com';

/** The 50 posts behind a sample account's activity count, as the public API returns them. */
export function demoActivityFeed(did: string | null, now: Date): unknown[] {
  const h = Object.values(DEMO_HANDLES).find((one) => one.did === did);
  const link = h?.linkTo ?? ((n: number) => `https://www.${hostOf(h)}/news/story-${n}`);
  return Array.from({ length: 50 }, (_, i) => ({
    post: {
      record: { createdAt: iso(now, 80 + i * 75) },
      embed:
        i < (h?.cards ?? 0)
          ? {
              $type: 'app.bsky.embed.external#view',
              external: { uri: link(i), title: HEADLINES[i % HEADLINES.length] },
            }
          : null,
    },
  }));
}

/** The newest posts of a sample account: a repost, a plain post, then link cards. */
function demoFeed(h: DemoHandle, now: Date, limit: number) {
  const host = hostOf(h);
  return Array.from({ length: limit }, (_, i) => {
    const createdAt = iso(now, 40 + i * 55);
    if (i === 0) {
      return {
        post: { record: { text: 'Worth a read.', createdAt }, likeCount: 4 },
        reason: { $type: 'app.bsky.feed.defs#reasonRepost' },
      };
    }
    if (i === 1) {
      return { post: { record: { text: 'Our newsroom is hiring.', createdAt }, likeCount: 12 } };
    }
    return {
      post: {
        record: { text: HEADLINES[i % HEADLINES.length], createdAt },
        embed: {
          $type: 'app.bsky.embed.external#view',
          external: {
            uri: `https://www.${host}/story-${i}`,
            title: HEADLINES[i % HEADLINES.length],
          },
        },
        likeCount: 30 + i,
        repostCount: i,
      },
    };
  });
}

/**
 * The sample directory's answer to a Bluesky public API address (spec 106): search, counts,
 * profiles and author feeds, in the API's own shape. The Playwright stub serves the same.
 * Searching for "offline" stands for Bluesky being out of reach (null).
 */
export function demoBlueskyAnswer(
  address: string,
  now: Date,
): { status: number; body: unknown } | null {
  const url = new URL(address);
  const method = url.pathname.replace('/xrpc/', '');
  const all = Object.values(DEMO_HANDLES);
  const byDid = (did: string | null) => all.find((h) => h.did === did);
  if (method === 'app.bsky.actor.searchActors') {
    const q = String(url.searchParams.get('q')).toLowerCase();
    if (q === 'offline') return null;
    const words = q.split(/\s+/).filter(Boolean);
    const found = all.filter((h) =>
      words.every((w) => `${h.displayName} ${h.handle}`.toLowerCase().includes(w)),
    );
    const start = Number(url.searchParams.get('cursor'));
    const end = start + Number(url.searchParams.get('limit'));
    return {
      status: 200,
      body: {
        actors: found.slice(start, end).map(actorOf),
        ...(end < found.length ? { cursor: String(end) } : {}),
      },
    };
  }
  if (method === 'app.bsky.actor.getProfiles') {
    const profiles = url.searchParams
      .getAll('actors')
      .map(byDid)
      .filter((h): h is DemoHandle => h !== undefined)
      .map((h) => ({ ...actorOf(h), followersCount: h.followers }));
    return { status: 200, body: { profiles } };
  }
  if (method === 'app.bsky.actor.getProfile') {
    const h = byDid(url.searchParams.get('actor'));
    if (!h) return { status: 400, body: { error: 'InvalidRequest' } };
    return {
      status: 200,
      body: {
        ...actorOf(h),
        followersCount: h.followers,
        followsCount: 180 + h.cards,
        postsCount: 1200 + h.cards * 210,
        createdAt: '2023-05-22T18:10:58.179Z',
      },
    };
  }
  if (method === 'app.bsky.feed.getAuthorFeed') {
    const h = byDid(url.searchParams.get('actor'));
    const limit = Number(url.searchParams.get('limit'));
    return { status: 200, body: { feed: h ? demoFeed(h, now, limit) : [] } };
  }
  return { status: 400, body: { error: 'InvalidRequest' } };
}

/**
 * The sample admin section (spec 078): the mockups' outlets, passes, errors, users and owner
 * rules, all in memory. `owner` makes the signed-in sample reader the owner.
 */
export function demoAdminApi(now: Date, admin = true, owner = true, trending = false): AdminApi {
  const outlets: AdminOutlet[] = [
    ['demo-outlet-1', 'chicago-tribune', 'Chicago Tribune', 'chicagotribune.com', false, true, 9],
    ['demo-outlet-2', 'los-angeles-times', 'Los Angeles Times', 'latimes.com', true, true, 6],
    ['demo-outlet-3', 'miami-herald', 'Miami Herald', 'miamiherald.com', true, true, 1204],
    ['demo-outlet-4', 'tampa-bay-times', 'Tampa Bay Times', 'tampabay.com', true, true, 310],
    [
      'demo-outlet-5',
      'washington-post',
      'The Washington Post',
      'washingtonpost.com',
      true,
      true,
      8,
    ],
    [
      'demo-outlet-6',
      'houston-chronicle',
      'Houston Chronicle',
      'houstonchronicle.com',
      true,
      false,
      0,
    ],
    ['demo-outlet-7', 'newsday', 'Newsday', 'newsday.com', true, true, 0],
    ['demo-outlet-8', 'grist', 'Grist', 'grist.org', false, true, 0],
    ['demo-outlet-9', 'longreads', 'Longreads', 'longreads.com', false, true, 2],
    [
      'demo-outlet-10',
      'high-country-news',
      'High Country News',
      'highcountrynews.org',
      false,
      true,
      12,
    ],
  ].map(([id, slug, name, domain, paywalled, active, items]) => ({
    id: id as string,
    slug: slug as string,
    name: name as string,
    homepage: `https://www.${domain as string}/`,
    domain: domain as string,
    paywalled: paywalled as boolean,
    active: active as boolean,
    createdAt: iso(now, 60 * 24 * 7),
    itemCount: items as number,
    shortLinks: id === 'demo-outlet-5' ? ['wapo.st'] : [],
    keepOtherSites: false,
    shareMinimum: 3,
    suggestions: id === 'demo-outlet-10' ? 1 : 0,
    addedAutomatically: trending && id === 'demo-outlet-8',
  }));
  const account = (
    id: string,
    sourceId: string,
    handle: string,
    over: Partial<AdminAccount> = {},
  ): AdminAccount => ({
    id,
    sourceId,
    handle,
    did: `did:plc:${id}`,
    active: true,
    evidence: 'domain_handle',
    lastSuccessAt: iso(now, 20),
    lastItemAt: iso(now, 29),
    failures: 0,
    handleMovedSince: null,
    linkPosts: 40,
    linksSkipped: 0,
    skippedSite: null,
    siteCheck: null,
    ...over,
  });
  const accounts: AdminAccount[] = [
    account('acc-1', 'demo-outlet-1', 'chicagotribune.com'),
    account('acc-2', 'demo-outlet-2', 'latimes.com'),
    account('acc-2b', 'demo-outlet-2', 'latimesopinion.bsky.social', {
      evidence: 'bluesky_verified',
      lastItemAt: iso(now, 48),
    }),
    account('acc-3', 'demo-outlet-3', 'miamiherald.com', {
      lastSuccessAt: iso(now, 200),
      lastItemAt: iso(now, 218),
      failures: 4,
    }),
    account('acc-4', 'demo-outlet-4', 'tampabaytimes.bsky.social', {
      evidence: 'bluesky_verified',
      lastSuccessAt: iso(now, 60 * 24 * 5),
      lastItemAt: iso(now, 60 * 24 * 5),
      handleMovedSince: iso(now, 60 * 24 * 5),
    }),
    account('acc-5', 'demo-outlet-5', 'washingtonpost.com'),
    account('acc-6', 'demo-outlet-6', 'houstonchronicle.bsky.social', {
      evidence: 'unverified',
      lastSuccessAt: iso(now, 60 * 24 * 2),
      lastItemAt: iso(now, 60 * 24 * 2),
    }),
    account('acc-8', 'demo-outlet-8', 'grist.org', {
      lastItemAt: null,
      linkPosts: 12,
      linksSkipped: 12,
      skippedSite: 'dlvr.it',
      siteCheck: 'unconfirmed',
    }),
    account('acc-9', 'demo-outlet-9', 'longreads.com', {
      lastItemAt: iso(now, 60 * 24 * 8),
      linkPosts: 6,
      linksSkipped: 6,
      skippedSite: 'newyorker.com',
    }),
    account('acc-10', 'demo-outlet-10', 'highcountrynews.org'),
  ];
  const runs: Run[] = [0, 10, 20, 30, 40, 60 * 24 * 9].map((ago, i) => ({
    id: `run-${i + 1}`,
    service: i === 2 ? 'gmail' : 'news',
    startedAt: iso(now, ago + 1),
    finishedAt: i === 3 ? null : iso(now, ago),
    status: i === 3 ? 'error' : 'success',
    itemsSeen: 212 - i * 7,
    itemsWritten: 9 - i,
    errorSummary: i === 3 ? 'Stopped after 10 min with no finish' : null,
    failingAccounts: i < 2 ? 1 : 0,
  }));
  const runAccounts = (runId: string): RunAccount[] => {
    const run = runs.find((r) => r.id === runId);
    if (!run || run.service !== 'news') return [];
    return accounts
      .filter((a) => a.active)
      .map((a, i): RunAccount => {
        const failed = a.failures > 0;
        return {
          id: `${runId}-${a.id}`,
          handle: a.handle,
          outlet: outlet(a.sourceId).name,
          status: failed ? 'error' : a.handleMovedSince ? 'handle_mismatch' : 'ok',
          startedAt: run.startedAt,
          finishedAt: run.finishedAt ?? run.startedAt,
          postsSeen: failed ? 0 : 40 + i * 6,
          created: failed ? 0 : 2 + (i % 3),
          updated: failed ? 0 : 6 + i,
          recorded: failed ? 0 : 3 + i,
          skipped: (i === 0 ? { no_card: 2 } : {}) as Record<string, number>,
          latencyMs: 800 + i * 100,
          error: failed ? 'Bluesky answered 502 Bad Gateway' : null,
        };
      });
  };
  const errors: WorkerError[] = [
    {
      id: 'err-1',
      service: 'news',
      type: 'HTTPStatusError',
      where: 'bluesky/client.py, fetch_author_feed',
      message: "Server error '502 Bad Gateway' for the author feed of miamiherald.com",
      occurrences: 14,
      firstSeenAt: iso(now, 60 * 24 * 2),
      lastSeenAt: iso(now, 1),
      triage: 'new',
      fixUrl: null,
      traceback:
        'Traceback (most recent call last):\n  File "news/bluesky/client.py", line 88, in fetch_author_feed\n    resp.raise_for_status()\nhttpx.HTTPStatusError: Server error \'502 Bad Gateway\'',
    },
    {
      id: 'err-2',
      service: 'gmail',
      type: 'ReadTimeout',
      where: 'gmail/api.py, list_messages',
      message: 'The read operation timed out',
      occurrences: 3,
      firstSeenAt: iso(now, 60 * 24 * 4),
      lastSeenAt: iso(now, 60 * 24),
      triage: 'fix_open',
      fixUrl: 'https://github.com/cmhac/news-reader/pull/1',
      traceback:
        'Traceback (most recent call last):\nhttpx.ReadTimeout: The read operation timed out',
    },
  ];
  const me = 'user-owner';
  const users: AdminUser[] = [
    {
      id: me,
      email: 'reader@example.com',
      joinedAt: iso(now, 60 * 24 * 6),
      lastSignInAt: iso(now, 60 * 3),
      outletsFollowed: 5,
      gmail: true,
      admin: true,
      owner,
      suspendedAt: null,
    },
    {
      id: 'user-sam',
      email: 'sam@example.com',
      joinedAt: iso(now, 60 * 24 * 2),
      lastSignInAt: iso(now, 60 * 24 * 2),
      outletsFollowed: 0,
      gmail: false,
      admin: true,
      owner: !owner,
      suspendedAt: null,
    },
    {
      id: 'user-reader',
      email: 'casey@example.com',
      joinedAt: iso(now, 60 * 24 * 3),
      lastSignInAt: iso(now, 60 * 5),
      outletsFollowed: 3,
      gmail: true,
      admin: false,
      owner: false,
      suspendedAt: null,
    },
    {
      id: 'user-pat',
      email: 'pat@example.com',
      joinedAt: iso(now, 60 * 24),
      lastSignInAt: null,
      outletsFollowed: 0,
      gmail: false,
      admin: false,
      owner: false,
      suspendedAt: iso(now, 60 * 20),
    },
  ];

  const refuse = (message: string, code: string, hint?: string): never => {
    throw new AdminError(explainAdmin({ message, code, hint }));
  };
  const guard = () => {
    if (!admin) refuse('only an administrator', '42501');
  };
  const outlet = (id: string) =>
    outlets.find((o) => o.id === id) ?? refuse('that outlet is no longer listed', 'P0002');
  const acc = (id: string) =>
    accounts.find((a) => a.id === id) ?? refuse('that account is no longer listed', 'P0002');
  const user = (id: string) =>
    users.find((u) => u.id === id) ?? refuse('that account no longer exists', 'P0002');
  const reader = (id: string) => {
    const u = user(id);
    if (u.admin) refuse('administrators cannot be suspended or deleted', '42501', 'admin');
    return u;
  };
  const known = (input: string) => DEMO_HANDLES[normalize(input)] ?? null;
  const directory = blueskyDirectory(async (address) => {
    const answer = demoBlueskyAnswer(address, now);
    if (answer === null) throw new TypeError('Failed to fetch');
    return {
      ok: answer.status < 300,
      status: answer.status,
      json: async () => answer.body,
    } as Response;
  });
  let nextId = 100;

  const invitations = demoInvitationsApi(
    now,
    'reader@example.com',
    () => users.map((u) => u.email),
    owner,
  );
  const registry = demoRegistry(now, outlets, outlet, refuse);
  const trends = demoTrendsAdmin(now, trending, refuse);
  const guarded =
    <A extends unknown[], R>(fn: (...args: A) => Promise<R>) =>
    async (...args: A) => {
      guard();
      return fn(...args);
    };

  return {
    invitations: guarded(invitations.invitations),
    invite: guarded(invitations.invite),
    resendInvitation: guarded(invitations.resendInvitation),
    cancelInvitation: guarded(invitations.cancelInvitation),
    signupSettings: guarded(invitations.signupSettings),
    setInviteOnly: guarded(invitations.setInviteOnly),
    domains: guarded(registry.domains),
    addDomain: guarded(registry.addDomain),
    removeDomain: guarded(registry.removeDomain),
    setKeepOtherSites: guarded(registry.setKeepOtherSites),
    suggestions: guarded(registry.suggestions),
    ignoreDomain: guarded(registry.ignoreDomain),
    setShareMinimum: guarded(registry.setShareMinimum),
    sharedCounts: guarded(registry.sharedCounts),
    sharedStories: guarded(registry.sharedStories),
    removeSharedStory: guarded(registry.removeSharedStory),
    sharedReading: guarded(registry.sharedReading),
    runShares: guarded(registry.runShares),
    trendOutage: guarded(trends.trendOutage),
    foundSites: guarded(trends.foundSites),
    dismissFoundSite: guarded(trends.dismissFoundSite),
    me: async () => ({ admin, owner: admin && owner }),
    outlets: async () => (guard(), outlets.map((o) => ({ ...o }))),
    accounts: async () => (guard(), accounts.map((a) => ({ ...a }))),
    async saveOutlet(id, d) {
      guard();
      if (!d.name.trim() || !/\./.test(d.domain) || !/^https?:\/\//.test(d.homepage)) {
        refuse('the outlet needs a name, a homepage and a domain', '22023');
      }
      if (id === null) {
        if (!/^[a-z0-9][a-z0-9-]*$/.test(d.slug)) {
          refuse('the short name may use lower-case letters, digits and dashes', '22023');
        }
        if (outlets.some((o) => o.slug === d.slug)) {
          refuse(`another outlet already uses the short name ${d.slug}`, '23505');
        }
        nextId += 1;
        const created = {
          ...d,
          name: d.name.trim(),
          id: `demo-outlet-${nextId}`,
          active: true,
          createdAt: now.toISOString(),
          itemCount: 0,
          shortLinks: [],
          keepOtherSites: false,
          shareMinimum: 3,
          suggestions: 0,
          addedAutomatically: false,
        };
        outlets.push(created);
        outlets.sort((a, b) => a.name.localeCompare(b.name));
        return created.id;
      }
      const o = outlet(id);
      Object.assign(o, { ...d, slug: o.slug, name: d.name.trim() });
      return o.id;
    },
    async setOutletActive(id, active) {
      guard();
      outlet(id).active = active;
    },
    async removeOutlet(id, typedName) {
      guard();
      const o = outlet(id);
      if (typedName.trim() !== o.name) refuse('type the outlet’s name to remove it', '22023');
      outlets.splice(outlets.indexOf(o), 1);
      for (let i = accounts.length - 1; i >= 0; i -= 1) {
        if (accounts[i]?.sourceId === id) accounts.splice(i, 1);
      }
    },
    async addAccount(sourceId, did, handle, evidence) {
      guard();
      outlet(sourceId);
      const taken = accounts.find((a) => a.did === did);
      if (taken) {
        refuse(`that Bluesky account already belongs to ${outlet(taken.sourceId).name}`, '23505');
      }
      nextId += 1;
      const id = `acc-${nextId}`;
      accounts.push(
        account(id, sourceId, handle, {
          did,
          evidence,
          lastSuccessAt: null,
          lastItemAt: null,
          linkPosts: 0,
        }),
      );
      return id;
    },
    async setAccountActive(id, active) {
      guard();
      acc(id).active = active;
    },
    async removeAccount(id) {
      guard();
      accounts.splice(accounts.indexOf(acc(id)), 1);
    },
    async updateHandle(id, handle, evidence) {
      guard();
      Object.assign(acc(id), { handle, evidence, handleMovedSince: null });
    },
    async checkShortLink(sourceId, host) {
      guard();
      const waiting = accounts.filter((a) => a.sourceId === sourceId && a.skippedSite === host);
      if (waiting.every((a) => a.siteCheck === null)) {
        refuse('there is nothing to check for that address', 'P0002');
      }
      for (const a of waiting) a.siteCheck = 'requested';
    },
    shortLinkServices: async () => (guard(), ['bit.ly', 'trib.al', 'visitlink.me', 'wapo.st']),
    async runs(before) {
      guard();
      return runs.filter((r) => !before || r.startedAt < before).map((r) => ({ ...r }));
    },
    runAccounts: async (runId) => (guard(), runAccounts(runId)),
    errors: async () => (guard(), errors.map(({ traceback: _t, ...e }) => ({ ...e }))),
    error: async (id) => {
      guard();
      const found = errors.find((e) => e.id === id);
      return found ? { ...found } : null;
    },
    users: async () => (guard(), users.map((u) => ({ ...u }))),
    async setAdmin(userId, value) {
      guard();
      if (!owner) refuse('only the owner', '42501', 'owner');
      const u = user(userId);
      if (u.owner) refuse('the owner cannot be changed', '42501', 'owner');
      if (value && u.suspendedAt) {
        refuse('unsuspend the account before making it an administrator', '22023');
      }
      u.admin = value;
    },
    async suspend(userId) {
      guard();
      reader(userId).suspendedAt = now.toISOString();
    },
    async unsuspend(userId) {
      guard();
      reader(userId).suspendedAt = null;
    },
    async deleteUser(userId, typedEmail) {
      guard();
      const u = reader(userId);
      if (typedEmail.trim().toLowerCase() !== u.email.toLowerCase()) {
        refuse('type the account’s email to delete it', '22023');
      }
      users.splice(users.indexOf(u), 1);
    },
    async lookUp(input) {
      const handle = normalize(input);
      if (!handle) throw new DirectoryError('empty');
      if (handle === 'offline.test') throw new DirectoryError('unreachable');
      const found = known(handle);
      if (!found) throw new DirectoryError('not_found');
      const { did, displayName, avatar, verified } = found;
      return { handle: found.handle, did, displayName, avatar, verified, evidence: 'unverified' };
    },
    async activity(did) {
      return activityOf(demoActivityFeed(did, now));
    },
    async handleOf(did) {
      if (did === 'did:plc:acc-4') return 'tampabay.com';
      return accounts.find((a) => a.did === did)?.handle ?? null;
    },
    search: (query, cursor) => directory.search(query, cursor),
    profile: (did) => directory.profile(did),
  };
}
