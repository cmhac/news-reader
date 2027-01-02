import { describe, expect, it } from 'vitest';
import { routeVariants, SNAPSHOT_MODES, SNAPSHOT_ROUTES, WIDTHS } from '../src/routes.js';

describe('routes', () => {
  it('covers each key route in normal and e-ink mode', () => {
    expect(routeVariants().slice(0, 64)).toEqual([
      '/feed',
      '/feed?mode=eink',
      '/feed/letter/demo-letter-1',
      '/feed/letter/demo-letter-1?mode=eink',
      '/saved',
      '/saved?mode=eink',
      '/saved/all',
      '/saved/all?mode=eink',
      '/saved/all/letter/demo-letter-4',
      '/saved/all/letter/demo-letter-4?mode=eink',
      '/saved/c/demo-collection-1',
      '/saved/c/demo-collection-1?mode=eink',
      '/feed?demo=queue',
      '/feed?demo=queue&mode=eink',
      '/saved/queue?demo=queue',
      '/saved/queue?demo=queue&mode=eink',
      '/saved/queue',
      '/saved/queue?mode=eink',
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
      '/admin/outlets',
      '/admin/outlets?mode=eink',
      '/admin/outlets/demo-outlet-3',
      '/admin/outlets/demo-outlet-3?mode=eink',
      '/admin/outlets/new',
      '/admin/outlets/new?mode=eink',
      '/admin/outlets/demo-outlet-10',
      '/admin/outlets/demo-outlet-10?mode=eink',
      '/admin/outlets/demo-outlet-2/domain',
      '/admin/outlets/demo-outlet-2/domain?mode=eink',
      '/admin/outlets/demo-outlet-2/shared',
      '/admin/outlets/demo-outlet-2/shared?mode=eink',
      '/admin/outlets/demo-outlet-5/shared',
      '/admin/outlets/demo-outlet-5/shared?mode=eink',
      '/admin/runs',
      '/admin/runs?mode=eink',
      '/admin/runs/run-1',
      '/admin/runs/run-1?mode=eink',
      '/admin/errors/err-1',
      '/admin/errors/err-1?mode=eink',
      '/admin/users',
      '/admin/users?mode=eink',
      '/admin/requests',
      '/admin/requests?mode=eink',
    ]);
  });
  it('covers each design system snapshot page in light, dark and e-ink', () => {
    const rest = routeVariants().slice(64);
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
