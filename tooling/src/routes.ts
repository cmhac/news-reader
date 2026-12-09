/** Key routes for the layout and accessibility gates. Placeholders until real screens exist. */
export const KEY_ROUTES = ['/feed', '/article/1', '/settings', '/sign-in'] as const;
export const MODES = ['', '?mode=eink'] as const;
export const WIDTHS = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'phone', width: 390, height: 844 },
] as const;

/** Design system snapshot pages (packages/ui), checked in all three modes. */
export const SNAPSHOT_ROUTES = [
  '/__ui/feed-item',
  '/__ui/web-view-frame',
  '/__ui/nav',
  '/__ui/source-row',
  '/__ui/states',
  '/__ui/feed',
  '/__ui/sample-screen',
] as const;
export const SNAPSHOT_MODES = ['?mode=light', '?mode=dark', '?mode=eink'] as const;

export const routeVariants = (): string[] => [
  ...KEY_ROUTES.flatMap((r) => MODES.map((m) => `${r}${m}`)),
  ...SNAPSHOT_ROUTES.flatMap((r) => SNAPSHOT_MODES.map((m) => `${r}${m}`)),
];
