import type { CatalogueApi, Outlet } from './catalogueApi';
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

/** The catalogue in memory. `hidden` (outlets not chosen) is shared with the demo feed so a choice shows at once. */
export function demoCatalogueApi(now: Date, hidden: Set<string>, admin = true): CatalogueApi {
  const outlets: Outlet[] = DEMO_OUTLETS.map((o) => ({
    id: o.id,
    name: o.name,
    domain: o.host,
    active: true,
  }));
  const requests = demoRequests(now);
  return {
    isAdmin: async () => admin,
    outlets: async () => outlets.map((o) => ({ ...o })),
    chosen: async () => new Set(outlets.filter((o) => !hidden.has(o.id)).map((o) => o.id)),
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
