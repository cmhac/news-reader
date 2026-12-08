import { describe, expect, it } from 'vitest';
import { routeVariants, WIDTHS } from '../src/routes.js';

describe('routes', () => {
  it('covers each key route in normal and e-ink mode', () => {
    expect(routeVariants()).toEqual([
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
  it('checks desktop and phone widths', () => {
    expect(WIDTHS.map((w) => w.name)).toEqual(['desktop', 'phone']);
  });
});
