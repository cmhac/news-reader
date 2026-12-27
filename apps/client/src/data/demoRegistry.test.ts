import { describe, expect, it } from 'vitest';
import { demoAdminApi } from './demoAdmin';

const NOW = new Date('2026-12-27T15:00:00Z');
const HCN = 'demo-outlet-10';

describe('the sample publication registry', () => {
  it('refuses a reader who is not an administrator', async () => {
    await expect(demoAdminApi(NOW, false).domains(HCN)).rejects.toThrow('Only an admin');
  });

  it('adds, refuses and removes domains like the server', async () => {
    const api = demoAdminApi(NOW);
    await api.addDomain(HCN, ' https://www.Example.org/Water/?x=1 ', true, false);
    await api.addDomain(HCN, 'example.org', false, false);
    await api.addDomain(HCN, 'a.example.org', true, false);
    const list = await api.domains(HCN);
    expect(list.map((d) => [`${d.host}${d.section}`, d.belongs, d.main])).toEqual([
      ['highcountrynews.org', true, true],
      ['a.example.org', true, false],
      ['example.org/water', true, false],
      ['example.org', false, false],
    ]);
    await expect(api.addDomain(HCN, 'example.org/water', true, false)).rejects.toThrow(
      'example.org/water is already in this list',
    );
    await expect(api.addDomain(HCN, 'chicagotribune.com', true, false)).rejects.toThrow(
      'chicagotribune.com already belongs to Chicago Tribune',
    );
    await expect(api.addDomain(HCN, 'words', true, false)).rejects.toThrow(/Enter a web address/);
    await api.removeDomain(list[1]!.id);
    expect(await api.domains(HCN)).toHaveLength(3);
    await expect(api.removeDomain('gone')).rejects.toThrow(/no longer in the list/);
  });

  it('answers a suggestion once', async () => {
    const api = demoAdminApi(NOW);
    expect(await api.suggestions(HCN)).toEqual([
      { host: 'hcn.org', section: '', posts: 31, links: 40 },
    ]);
    await api.ignoreDomain(HCN, 'hcn.org');
    expect(await api.suggestions(HCN)).toEqual([]);
    expect((await api.outlets()).find((o) => o.id === HCN)?.suggestions).toBe(0);
  });

  it('keeps shared-links settings, counts and stories in step', async () => {
    const api = demoAdminApi(NOW);
    const find = async (id: string) => (await api.outlets()).find((o) => o.id === id)!;
    await api.setSharedLinks(HCN, 'trial', 5);
    expect(await find(HCN)).toMatchObject({
      sharedLinks: 'trial',
      shareMinimum: 5,
      sharedSince: NOW.toISOString(),
    });
    expect(await api.sharedStories(HCN, 2)).toEqual([]);
    await api.setSharedLinks(HCN, 'off', 5);
    expect((await find(HCN)).sharedSince).toBeNull();

    const counts = await api.sharedCounts('demo-outlet-2');
    for (const { minimum, stories } of counts) {
      expect(await api.sharedStories('demo-outlet-2', minimum)).toHaveLength(stories);
    }
    const [first] = await api.sharedStories('demo-outlet-5', 3);
    await api.removeSharedStory(first!.id);
    expect((await api.sharedStories('demo-outlet-5', 3)).map((s) => s.id)).not.toContain(first!.id);
    await expect(api.removeSharedStory(first!.id)).rejects.toThrow(/no longer in the list/);
  });

  it('says how shared links were read', async () => {
    const api = demoAdminApi(NOW);
    expect((await api.sharedReading()).lastOkAt).toBe('2026-12-27T14:51:00.000Z');
    expect((await api.runShares('run-1'))?.storiesAdded).toBe(4);
    expect(await api.runShares('run-2')).toBeNull();
  });
});
