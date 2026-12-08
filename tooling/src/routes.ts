/** Key routes for the layout and accessibility gates. Placeholders until real screens exist. */
export const KEY_ROUTES = ['/feed', '/article/1', '/settings', '/sign-in'] as const;
export const MODES = ['', '?mode=eink'] as const;
export const WIDTHS = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'phone', width: 390, height: 844 },
] as const;

export const routeVariants = (): string[] =>
  KEY_ROUTES.flatMap((r) => MODES.map((m) => `${r}${m}`));
