import type { WaitingSite, TrendOutage, TrendsAdminApi } from './adminApi';

const iso = (now: Date, minutesAgo: number) =>
  new Date(now.getTime() - minutesAgo * 60_000).toISOString();

type Refuse = (message: string, code: string) => never;

/** The sample Admin for trending stories (spec 141). Only `?demo=trends` has sites waiting and an
 * outage, so every other sample screen stays as it was. */
export function demoTrendsAdmin(now: Date, trending: boolean, refuse: Refuse): TrendsAdminApi {
  const outage: TrendOutage | null = trending
    ? {
        since: iso(now, 95),
        error: 'Bluesky answered 502 for the list of trends',
        errorId: 'err-1',
        alertedAt: iso(now, 65),
      }
    : null;
  const sites: WaitingSite[] = trending
    ? [
        {
          id: 'found-1',
          host: 'thebaltimorebanner.com',
          name: 'The Baltimore Banner',
          handle: 'thebaltimorebanner.com',
          blueskyVerified: true,
          wikidataNews: false,
          clash: null,
          firstSeenAt: iso(now, 40),
        },
        {
          id: 'found-2',
          host: 'postguam.com',
          name: 'The Guam Daily Post',
          handle: null,
          blueskyVerified: false,
          wikidataNews: true,
          clash: null,
          firstSeenAt: iso(now, 60 * 5),
        },
        {
          id: 'found-3',
          host: 'highcountrynews.com',
          name: 'High Country News',
          handle: 'highcountrynews.com',
          blueskyVerified: true,
          wikidataNews: true,
          clash: 'High Country News',
          firstSeenAt: iso(now, 60 * 26),
        },
      ]
    : [];
  return {
    trendOutage: async () => outage,
    foundSites: async () => sites.map((s) => ({ ...s })),
    async dismissFoundSite(id) {
      const at = sites.findIndex((s) => s.id === id);
      if (at < 0) refuse('that site is no longer in the list', 'P0002');
      sites.splice(at, 1);
    },
  };
}
