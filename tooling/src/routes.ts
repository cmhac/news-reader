/** Key routes for the layout and accessibility gates (spec 023 and 025 screens, spec 026 public pages, spec 057 shared newsletter page, spec 062 setup, spec 078 admin section; the demo backend serves them in dev). */
export const KEY_ROUTES = [
  '/feed',
  '/feed/letter/demo-letter-1',
  // Spec 100 and 110: the Saved list of collections, All, a saved newsletter opened from All,
  // and a named sample collection.
  '/saved',
  '/saved/all',
  '/saved/all/letter/demo-letter-4',
  '/saved/c/demo-collection-1',
  // Spec 149: the Pile over the feed, and the Queue page with five items and with none.
  '/feed?demo=queue',
  '/saved/queue?demo=queue',
  '/saved/queue',
  '/sources',
  '/sources/request',
  // Spec 084: Discover and an outlet's preview.
  '/sources/discover',
  '/sources/discover/demo-outlet-1',
  '/settings',
  '/setup',
  '/sources/senders',
  '/sign-in',
  '/',
  '/privacy',
  // Spec 057: the sample app's shared newsletter (DEMO_SHARED_TOKEN in apps/client/src/data/shareApi.ts).
  '/shared/0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  // Spec 078: the admin section (the sample reader is the owner).
  '/admin/outlets',
  '/admin/outlets/demo-outlet-3',
  '/admin/outlets/new',
  // Spec 124: a suggested domain, adding one, and the stories people share.
  '/admin/outlets/demo-outlet-10',
  '/admin/outlets/demo-outlet-2/domain',
  '/admin/outlets/demo-outlet-2/shared',
  '/admin/outlets/demo-outlet-5/shared',
  '/admin/runs',
  '/admin/runs/run-1',
  '/admin/errors/err-1',
  '/admin/users',
  '/admin/requests',
] as const;
export const MODES = ['', '?mode=eink'] as const;
export const WIDTHS = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'phone', width: 390, height: 844 },
] as const;

/** Design system snapshot pages (packages/ui), checked in all three modes. */
export const SNAPSHOT_ROUTES = [
  '/__ui/feed-item',
  '/__ui/letter-frame',
  '/__ui/nav',
  '/__ui/source-row',
  '/__ui/switch',
  '/__ui/radio-row',
  '/__ui/states',
  '/__ui/feed',
  '/__ui/sample-screen',
  '/__ui/sign-in',
] as const;
export const SNAPSHOT_MODES = ['?mode=light', '?mode=dark', '?mode=eink'] as const;

export const routeVariants = (): string[] => [
  ...KEY_ROUTES.flatMap((r) =>
    MODES.map((m) => `${r}${r.includes('?') ? m.replace('?', '&') : m}`),
  ),
  ...SNAPSHOT_ROUTES.flatMap((r) => SNAPSHOT_MODES.map((m) => `${r}${m}`)),
];
