import {
  SHARE_MINIMUMS,
  type AdminOutlet,
  type DomainSuggestion,
  type OutletDomain,
  type RegistryApi,
  type RunShares,
  type AdminSharedStory,
} from './adminApi';

type Refuse = (message: string, code: string) => never;

const DAY = 86_400_000;

const HEADLINES = [
  'City council passes budget after all-night meeting',
  'What the new transit fares will cost you',
  'A flood plan 10 years in the making',
  'School board picks its next superintendent',
  'The library that never closes',
  'Why the bridge repairs are late again',
];
const PLACES = ['Harbor', 'Eastside', 'Hillcrest', 'Riverside', 'Midtown', 'Lakeview'];

/** An address's site and section, checked the way the database checks a pasted one. */
function place(address: string, refuse: Refuse): { host: string; section: string } {
  const text = address
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
    .replace(/[?#].*$/, '');
  const slash = text.indexOf('/');
  const host = (slash < 0 ? text : text.slice(0, slash)).replace(/^www\./, '');
  const section = slash < 0 ? '' : text.slice(slash).replace(/\/+$/, '');
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host)) {
    refuse('enter a web address, like example.com or example.com/sports', '22023');
  }
  return { host, section };
}

/** The sample publication registry (spec 124): domains, suggestions and shared links in memory. */
export function demoRegistry(
  now: Date,
  outlets: AdminOutlet[],
  outlet: (id: string) => AdminOutlet,
  refuse: Refuse,
): RegistryApi {
  const rules: (OutletDomain & { sourceId: string })[] = [
    { host: 'latimes.com', section: '/games', belongs: false, main: false },
  ].map((r) => ({ ...r, id: 'rule-1', sourceId: 'demo-outlet-2' }));
  const suggested: (DomainSuggestion & { sourceId: string })[] = [
    { sourceId: 'demo-outlet-10', host: 'hcn.org', section: '', posts: 31, links: 40 },
  ];
  const stories = new Map<string, AdminSharedStory[]>(
    [
      { id: 'demo-outlet-2', state: 'counting' as const },
      { id: 'demo-outlet-5', state: 'added' as const },
    ].map(({ id, state }) => [
      id,
      HEADLINES.flatMap((headline, h) =>
        PLACES.map((area, p): AdminSharedStory => {
          const n = p * HEADLINES.length + h;
          const people = [3, 17, 5, 42, 2, 8, 4][n % 7]!;
          return {
            id: `${id}-story-${n}`,
            title: `${area}: ${headline}`,
            url: `https://www.${outlet(id).domain}/2026/story-${n}`,
            people,
            firstSharedAt: new Date(now.getTime() - (25 + n * 170) * 60_000).toISOString(),
            state: people < 3 ? 'counting' : state,
          };
        }),
      ).sort((a, b) => b.firstSharedAt.localeCompare(a.firstSharedAt)),
    ]),
  );
  let nextId = 1;

  const domainsOf = (o: AdminOutlet): OutletDomain[] => [
    { id: `main-${o.id}`, host: o.domain, section: '', belongs: true, main: true },
    ...rules
      .filter((r) => r.sourceId === o.id)
      .map(({ sourceId: _s, ...r }) => r)
      .sort((a, b) => Number(b.belongs) - Number(a.belongs) || a.host.localeCompare(b.host)),
  ];
  const withdraw = (sourceId: string, host: string, section: string) => {
    const at = suggested.findIndex(
      (s) => s.sourceId === sourceId && s.host === host && s.section === section,
    );
    if (at >= 0) suggested.splice(at, 1);
    outlet(sourceId).suggestions = suggested.filter((s) => s.sourceId === sourceId).length;
  };
  const storiesOf = (o: AdminOutlet) => stories.get(o.id) ?? [];

  return {
    domains: async (sourceId) => domainsOf(outlet(sourceId)),
    async addDomain(sourceId, address, belongs) {
      const { host, section } = place(address, refuse);
      const same = (r: OutletDomain) => r.host === host && r.section === section;
      if (domainsOf(outlet(sourceId)).some(same)) {
        refuse(`${host}${section} is already in this list`, '23505');
      }
      const owner = outlets.find((o) => domainsOf(o).some((r) => r.belongs && same(r)));
      if (belongs && owner) refuse(`${host}${section} already belongs to ${owner.name}`, '23505');
      nextId += 1;
      rules.push({ id: `rule-${nextId}`, sourceId, host, section, belongs, main: false });
      withdraw(sourceId, host, section);
    },
    async removeDomain(id) {
      const at = rules.findIndex((r) => r.id === id);
      if (at < 0) refuse('that domain is no longer in the list', 'P0002');
      rules.splice(at, 1);
    },
    async setKeepOtherSites(sourceId, on) {
      outlet(sourceId).keepOtherSites = on;
    },
    suggestions: async (sourceId) =>
      suggested.filter((s) => s.sourceId === sourceId).map(({ sourceId: _s, ...s }) => s),
    async ignoreDomain(sourceId, address) {
      const { host, section } = place(address, refuse);
      withdraw(sourceId, host, section);
    },
    async setSharedLinks(sourceId, mode, minimum) {
      const o = outlet(sourceId);
      o.sharedSince = mode === 'off' ? null : (o.sharedSince ?? now.toISOString());
      o.sharedLinks = mode;
      o.shareMinimum = minimum;
    },
    async sharedCounts(sourceId) {
      const found = storiesOf(outlet(sourceId));
      return SHARE_MINIMUMS.map((minimum) => {
        const count = found.filter((s) => s.people >= minimum).length;
        return { minimum, stories: count, perDay: Math.round((count / 7) * 10) / 10 };
      });
    },
    async sharedStories(sourceId, minimum) {
      const o = outlet(sourceId);
      return storiesOf(o)
        .filter((s) => s.state === 'added' || (o.sharedLinks === 'trial' && s.people >= minimum))
        .map((s) => ({ ...s }));
    },
    async removeSharedStory(id) {
      for (const list of stories.values()) {
        const at = list.findIndex((s) => s.id === id);
        if (at >= 0) {
          list.splice(at, 1);
          return;
        }
      }
      refuse('that story is no longer in the list', 'P0002');
    },
    sharedReading: async () => ({
      neededSince: new Date(now.getTime() - DAY).toISOString(),
      lastOkAt: new Date(now.getTime() - 9 * 60_000).toISOString(),
    }),
    runShares: async (runId): Promise<RunShares | null> =>
      runId === 'run-1'
        ? {
            ok: true,
            postsRead: 20981,
            linksMatched: 214,
            storiesAdded: 4,
            gapFrom: null,
            gapTo: null,
            latencyMs: 12100,
            error: null,
          }
        : null,
  };
}
