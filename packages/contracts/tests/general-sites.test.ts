import { describe, expect, it } from 'vitest';
import groups from '../data/general-sites.json' with { type: 'json' };

const lists: string[][] = Object.values(groups);

describe('data/general-sites.json', () => {
  it('lists each site once, in order, in lower case and without www', () => {
    const sites = lists.flat();
    expect(new Set(sites).size).toBe(sites.length);
    for (const list of lists) expect(list).toEqual([...list].sort());
    for (const site of sites) {
      expect(site).toMatch(/^(?!www\.)[a-z0-9-]+(\.[a-z0-9-]+)+$/);
    }
  });

  it('has the group whose sites give each publisher a name of its own', () => {
    expect(groups.publishing).toContain('substack.com');
  });
});
