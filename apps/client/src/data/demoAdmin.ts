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
import { activityOf, DirectoryError, normalize, type Identity } from './bluesky';
import { demoInvitationsApi } from './invitations';

const iso = (now: Date, minutesAgo: number) =>
  new Date(now.getTime() - minutesAgo * 60_000).toISOString();

/** Handles the sample directory knows: a domain handle with cards, one with none, and the rest. */
export const DEMO_HANDLES: Record<string, Omit<Identity, 'evidence'> & { cards: number }> = {
  'houstonchronicle.com': {
    handle: 'houstonchronicle.com',
    did: 'did:plc:demohouston',
    displayName: 'Houston Chronicle',
    avatar: null,
    verified: false,
    cards: 38,
  },
  'heraldsports.bsky.social': {
    handle: 'heraldsports.bsky.social',
    did: 'did:plc:demoheraldsports',
    displayName: 'Herald Sports',
    avatar: null,
    verified: false,
    cards: 0,
  },
  'chicagotribune.com': {
    handle: 'chicagotribune.com',
    did: 'did:plc:demochicago',
    displayName: 'Chicago Tribune',
    avatar: null,
    verified: false,
    cards: 41,
  },
  'tampabay.com': {
    handle: 'tampabay.com',
    did: 'did:plc:acc-4',
    displayName: 'Tampa Bay Times',
    avatar: null,
    verified: false,
    cards: 30,
  },
};

const HEADLINES = [
  'City council approves flood plan',
  'What the new toll lanes will cost you',
  'Astros trade talks heat up',
];

/**
 * The sample admin section (spec 078): the mockups' outlets, passes, errors, users and owner
 * rules, all in memory. `owner` makes the signed-in sample reader the owner.
 */
export function demoAdminApi(now: Date, admin = true, owner = true): AdminApi {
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
  let nextId = 100;

  const invitations = demoInvitationsApi(
    now,
    'reader@example.com',
    () => users.map((u) => u.email),
    owner,
  );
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
      const found = Object.values(DEMO_HANDLES).find((h) => h.did === did);
      const cards = found?.cards ?? 0;
      const host = found && !found.handle.endsWith('.bsky.social') ? found.handle : 'example.com';
      const feed = Array.from({ length: 50 }, (_, i) => ({
        post: {
          record: { createdAt: iso(now, 80 + i * 75) },
          embed:
            i < cards
              ? {
                  $type: 'app.bsky.embed.external#view',
                  external: {
                    uri: `https://www.${host}/story-${i}`,
                    title: HEADLINES[i % HEADLINES.length],
                  },
                }
              : null,
        },
      }));
      return activityOf(feed);
    },
    async handleOf(did) {
      if (did === 'did:plc:acc-4') return 'tampabay.com';
      return accounts.find((a) => a.did === did)?.handle ?? null;
    },
  };
}
