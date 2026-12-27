import { describe, expect, it } from 'vitest';
import sites from '../data/general-sites.json' with { type: 'json' };

describe('data/general-sites.json', () => {
  it('lists each host once, in order, in lower case and without www', () => {
    expect(sites).toEqual([...new Set(sites)].sort());
    for (const site of sites) {
      expect(site).toMatch(/^(?!www\.)[a-z0-9-]+(\.[a-z0-9-]+)+$/);
    }
  });
});
