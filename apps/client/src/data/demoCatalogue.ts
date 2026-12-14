import { DirectoryError, evidenceFor, normalize, type Directory, type Identity } from './bluesky';
import type { Account, CatalogueApi, Outlet } from './catalogueApi';
import { CatalogueError, explainRequest } from './catalogueApi';
import { DEMO_OUTLETS } from './demoData';
import {
  bareDomain,
  checkRequest,
  LIMITS,
  type MyRequest,
  type WaitingRequest,
} from './outletRequest';
import type { AccountDetails, Onboarding, SettingsApi, Theme } from './settingsApi';

/** Sample Bluesky accounts, one in each state the Sources mockups draw. Not real data. */
export function demoAccounts(now: Date): Account[] {
  const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();
  const base = (i: number, handle: string): Account => {
    const outlet = DEMO_OUTLETS[i] as (typeof DEMO_OUTLETS)[number];
    return {
      id: `demo-account-${i + 1}`,
      sourceId: outlet.id,
      sourceName: outlet.name,
      sourceDomain: outlet.host,
      did: `did:plc:demo${i + 1}`,
      handle,
      active: true,
      evidence: 'domain_handle',
      checkedAt: ago(60 * 24),
      lastSuccessAt: ago(8),
      lastItemAt: ago(17),
      consecutiveFailures: 0,
      handleMismatchSince: null,
      itemCount: 120 + i * 37,
    };
  };
  return [
    base(0, 'chicagotribune.com'),
    {
      ...base(2, 'miamiherald.com'),
      lastSuccessAt: ago(200),
      lastItemAt: ago(218),
      consecutiveFailures: 4,
    },
    {
      ...base(3, 'tampabaytimes.bsky.social'),
      evidence: 'bluesky_verified',
      lastSuccessAt: ago(60 * 20),
      handleMismatchSince: ago(95),
    },
    { ...base(4, 'washingtonpost.com'), active: false, lastSuccessAt: ago(400) },
  ];
}

/** Handles the sample directory knows, with what Bluesky would answer. */
const DEMO_HANDLES: Record<string, { did: string; displayName: string; verified?: boolean }> = {
  'latimes.com': { did: 'did:plc:demolatimes', displayName: 'Los Angeles Times' },
  'houstonchronicle.com': { did: 'did:plc:demohouston', displayName: 'Houston Chronicle' },
  'tribnews.bsky.social': { did: 'did:plc:demotrib', displayName: 'Trib News' },
  'miamiherald.com': { did: 'did:plc:demo3', displayName: 'Miami Herald' },
  'tampabay.com': { did: 'did:plc:demo4', displayName: 'Tampa Bay Times' },
  'chicagotribune.com': { did: 'did:plc:demo1', displayName: 'Chicago Tribune' },
  'washingtonpost.com': { did: 'did:plc:demo5', displayName: 'The Washington Post' },
  'sfchronicle.bsky.social': {
    did: 'did:plc:demosf',
    displayName: 'San Francisco Chronicle',
    verified: true,
  },
};

/** A Bluesky directory with no network, for the sample app. `offline.example` acts unreachable. */
export function demoDirectory(): Directory {
  const resolve = async (input: string) => {
    const handle = normalize(input);
    if (handle === 'offline.example') throw new DirectoryError('unreachable');
    return DEMO_HANDLES[handle]?.did ?? null;
  };
  return {
    resolve,
    async handleOf(did) {
      return Object.entries(DEMO_HANDLES).find(([, v]) => v.did === did)?.[0] ?? null;
    },
    async lookUp(input, domain): Promise<Identity> {
      const handle = normalize(input);
      if (!handle) throw new DirectoryError('empty');
      await resolve(handle);
      const known = DEMO_HANDLES[handle];
      if (!known) throw new DirectoryError('not_found');
      const did = known.did;
      const profile = known.verified ? { verification: { verifiedStatus: 'valid' } } : {};
      return {
        handle,
        did,
        evidence: evidenceFor(handle, domain, profile),
        displayName: known.displayName,
        avatar: null,
      };
    },
  };
}

/** The catalogue in memory. `hidden` (outlets not chosen) is shared with the demo feed so a choice shows at once. */
export function demoCatalogueApi(now: Date, hidden: Set<string>, admin = true): CatalogueApi {
  const outlets: Outlet[] = DEMO_OUTLETS.map((o) => ({
    id: o.id,
    name: o.name,
    domain: o.host,
    active: true,
  }));
  const accounts = demoAccounts(now);
  const find = (id: string) => {
    const account = accounts.find((a) => a.id === id);
    if (!account) throw new CatalogueError('That account is no longer listed.');
    return account;
  };
  const requests = demoRequests(now);
  return {
    isAdmin: async () => admin,
    outlets: async () => outlets.map((o) => ({ ...o })),
    accounts: async () => accounts.map((a) => ({ ...a })),
    async setActive(id, active) {
      find(id).active = active;
    },
    async remove(id) {
      find(id);
      accounts.splice(
        accounts.findIndex((a) => a.id === id),
        1,
      );
    },
    async updateHandle(id, handle, evidence) {
      Object.assign(find(id), {
        handle,
        evidence,
        handleMismatchSince: null,
        checkedAt: new Date().toISOString(),
      });
    },
    async setChosen(sourceId, chosen) {
      if (chosen) hidden.delete(sourceId);
      else hidden.add(sourceId);
    },
    async requestOutlet(name, website, note) {
      const domain = bareDomain(website);
      if (domain === 'offline.example') {
        throw new CatalogueError(explainRequest({ message: 'Failed to fetch' }));
      }
      const wrong = checkRequest(name, website, note);
      if (wrong) throw new CatalogueError(wrong);
      const listed = outlets.find((o) => bareDomain(o.domain) === domain);
      if (listed) {
        throw new CatalogueError(
          explainRequest({
            code: '23505',
            hint: 'listed',
            message: `${listed.name} is already in the list`,
          }),
        );
      }
      const mine = requests.mine.filter((r) => r.status === 'waiting');
      if (mine.some((r) => r.domain === domain)) {
        throw new CatalogueError(
          explainRequest({
            code: '23505',
            hint: 'asked',
            message: `you already asked for ${domain}`,
          }),
        );
      }
      if (mine.length >= LIMITS.waiting)
        throw new CatalogueError(explainRequest({ code: '54000', message: '' }));
      const id = `demo-request-${requests.mine.length + requests.others.length + 1}`;
      requests.mine.unshift({
        id,
        name: name.trim(),
        website: website.trim(),
        domain,
        note: note.trim() || null,
        status: 'waiting',
        createdAt: new Date().toISOString(),
        answeredAt: null,
      });
      return id;
    },
    myRequests: async () => requests.mine.map((r) => ({ ...r })),
    async adminRequests() {
      if (!admin) throw new CatalogueError('Only an administrator can change sources.');
      const mine: WaitingRequest[] = requests.mine
        .filter((r) => r.status === 'waiting')
        .map((r) => ({
          id: r.id,
          domain: r.domain,
          name: r.name,
          website: r.website,
          note: r.note,
          email: DEMO_ACCOUNT.email,
          createdAt: r.createdAt,
        }));
      return [...mine, ...requests.others].map((r) => ({ ...r }));
    },
    async answerRequests(domain, status) {
      if (!admin) throw new CatalogueError('Only an administrator can change sources.');
      const at = new Date().toISOString();
      let count = 0;
      for (const r of requests.mine) {
        if (r.domain === domain && r.status === 'waiting') {
          Object.assign(r, { status, answeredAt: at });
          count += 1;
        }
      }
      const before = requests.others.length;
      requests.others = requests.others.filter((r) => r.domain !== domain);
      return count + before - requests.others.length;
    },
  };
}

/** Sample requests: the reader's own (answered both ways) and other readers' waiting ones. */
export function demoRequests(now: Date): { mine: MyRequest[]; others: WaitingRequest[] } {
  const ago = (hours: number) => new Date(now.getTime() - hours * 3_600_000).toISOString();
  return {
    mine: [
      {
        id: 'demo-request-1',
        name: 'Los Angeles Times',
        website: 'latimes.com',
        domain: 'latimes.com',
        note: null,
        status: 'added',
        createdAt: ago(30),
        answeredAt: ago(20),
      },
      {
        id: 'demo-request-2',
        name: 'The Atlantic',
        website: 'https://www.theatlantic.com/',
        domain: 'theatlantic.com',
        note: 'Magazine, mostly long reads',
        status: 'not_added',
        createdAt: ago(52),
        answeredAt: ago(48),
      },
    ],
    others: [
      {
        id: 'demo-request-3',
        domain: 'houstonchronicle.com',
        name: 'Houston Chronicle',
        website: 'houstonchronicle.com',
        note: 'For Texas politics',
        email: 'sam@example.com',
        createdAt: ago(26),
      },
      {
        id: 'demo-request-4',
        domain: 'axios.com',
        name: 'Axios Local',
        website: 'https://www.axios.com/local',
        note: null,
        email: 'lee@example.com',
        createdAt: ago(3),
      },
    ],
  };
}

export const DEMO_ACCOUNT: AccountDetails = {
  email: 'reader@example.com',
  method: 'google',
  since: '2026-12-08T15:00:00Z',
};

/**
 * Settings in memory for the sample app. With `failSave`, saving acts like a server error. The
 * sample reader finished setup long ago unless `onboarding` says otherwise (`?demo=onboarding`).
 */
export function demoSettingsApi(
  failSave = false,
  onboarding: Onboarding = { state: 'finished', step: null },
): SettingsApi {
  let theme: Theme | null = null;
  let setup = { ...onboarding };
  return {
    onboarding: async () => ({ ...setup }),
    async saveOnboarding(state, step = null) {
      setup = { state, step };
    },
    theme: async () => theme,
    async saveTheme(next) {
      if (failSave) throw new Error('The sample server is set to refuse saves.');
      theme = next;
    },
    account: async () => DEMO_ACCOUNT,
  };
}
