import { describe, expect, it } from 'vitest';
import { routeVariants, SNAPSHOT_MODES, SNAPSHOT_ROUTES, WIDTHS } from '../src/routes.js';

describe('routes', () => {
  it('covers each key route in normal and e-ink mode', () => {
    expect(routeVariants().slice(0, 26)).toEqual([
      '/feed',
      '/feed?mode=eink',
      '/feed/letter/demo-letter-1',
      '/feed/letter/demo-letter-1?mode=eink',
      '/sources',
      '/sources?mode=eink',
      '/sources/request',
      '/sources/request?mode=eink',
      '/sources/discover',
      '/sources/discover?mode=eink',
      '/sources/discover/demo-outlet-1',
      '/sources/discover/demo-outlet-1?mode=eink',
      '/settings',
      '/settings?mode=eink',
      '/setup',
      '/setup?mode=eink',
      '/sources/senders',
      '/sources/senders?mode=eink',
      '/sign-in',
      '/sign-in?mode=eink',
      '/',
      '/?mode=eink',
      '/privacy',
      '/privacy?mode=eink',
      '/shared/0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      '/shared/0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef?mode=eink',
    ]);
  });
  it('covers each design system snapshot page in light, dark and e-ink', () => {
    const rest = routeVariants().slice(26);
    expect(rest).toHaveLength(SNAPSHOT_ROUTES.length * SNAPSHOT_MODES.length);
    expect(rest).toContain('/__ui/letter-frame?mode=eink');
    expect(rest).toContain('/__ui/feed-item?mode=dark');
    expect(rest).toContain('/__ui/sign-in?mode=eink');
    expect(SNAPSHOT_MODES).toEqual(['?mode=light', '?mode=dark', '?mode=eink']);
  });
  it('checks desktop and phone widths', () => {
    expect(WIDTHS.map((w) => w.name)).toEqual(['desktop', 'phone']);
  });
});
