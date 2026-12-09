import { describe, expect, it } from 'vitest';
import { routeVariants, SNAPSHOT_MODES, SNAPSHOT_ROUTES, WIDTHS } from '../src/routes.js';

describe('routes', () => {
  it('covers each key route in normal and e-ink mode', () => {
    expect(routeVariants().slice(0, 8)).toEqual([
      '/feed',
      '/feed?mode=eink',
      '/article/1',
      '/article/1?mode=eink',
      '/settings',
      '/settings?mode=eink',
      '/sign-in',
      '/sign-in?mode=eink',
    ]);
  });
  it('covers each design system snapshot page in light, dark and e-ink', () => {
    const rest = routeVariants().slice(8);
    expect(rest).toHaveLength(SNAPSHOT_ROUTES.length * SNAPSHOT_MODES.length);
    expect(rest).toContain('/__ui/web-view-frame?mode=eink');
    expect(rest).toContain('/__ui/feed-item?mode=dark');
    expect(SNAPSHOT_MODES).toEqual(['?mode=light', '?mode=dark', '?mode=eink']);
  });
  it('checks desktop and phone widths', () => {
    expect(WIDTHS.map((w) => w.name)).toEqual(['desktop', 'phone']);
  });
});
