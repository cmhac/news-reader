import { describe, expect, it } from 'vitest';
import cases from '../../../../packages/contracts/fixtures/domain-rule-cases.json' with { type: 'json' };
import { linkedDomains, matching, ownerOf } from './domainRules';

describe('ownerOf', () => {
  // The same cases as the news job's rules.py.
  it.each(cases.cases)('$name', ({ url, owner }) => {
    expect(ownerOf(url, cases.rules)).toBe(owner);
  });

  it('finds nothing for an address it cannot read', () => {
    expect(matching('https://', cases.rules)).toEqual([]);
  });
});

const links = (n: number, to: (i: number) => string) => Array.from({ length: n }, (_, i) => to(i));
const linked = (list: string[], domain = 'highcountrynews.org') =>
  linkedDomains(list, domain, ['nyti.ms'], ['nytimes.com']);

describe('linkedDomains', () => {
  it('offers another site with its count, and leaves out the main domain', () => {
    expect(
      linked([
        ...links(9, (i) => `https://www.hcn.org/issues/2026/${i}`),
        ...links(2, (i) => `https://hcn.org/articles/story/${i}`),
        ...links(5, (i) => `https://www.highcountrynews.org/a/${i}`),
      ]),
    ).toEqual([{ host: 'hcn.org', section: '', count: 11, clear: true }]);
  });

  it('names the section when every link shares it, and never a date', () => {
    expect(linked(links(3, (i) => `https://mag.test/Reports/${i}`))).toEqual([
      { host: 'mag.test', section: '/reports', count: 3, clear: false },
    ]);
    expect(linked(links(3, (i) => `https://mag.test/2026/${i}`))).toEqual([
      { host: 'mag.test', section: '', count: 3, clear: false },
    ]);
  });

  it('offers a section of a listed outlet’s site only when most links go there', () => {
    const athletic = links(9, (i) => `https://www.nytimes.com/athletic/${i}/2026/game`);
    expect(linked([...athletic, ...links(4, (i) => `https://nytimes.com/2026/${i}`)])).toEqual([
      { host: 'nytimes.com', section: '/athletic', count: 9, clear: false },
    ]);
    expect(linked([...athletic, ...links(9, (i) => `https://nytimes.com/2026/${i}`)])).toEqual([]);
  });

  it('is clear about a site in 5 posts and a fifth of the links', () => {
    const clear = (at: number, elsewhere: number) =>
      linked([
        ...links(at, (i) => `https://mag.test/2026/${i}`),
        ...links(elsewhere, (i) => `https://highcountrynews.org/a/${i}`),
      ])[0]?.clear;
    expect(clear(5, 20)).toBe(true);
    expect(clear(5, 21)).toBe(false);
    expect(clear(4, 0)).toBe(false);
  });

  it('leaves out short links, general sites, rare ones and words', () => {
    expect(
      linked([
        ...links(4, (i) => `https://sho.test/${i}a`),
        ...links(4, (i) => `https://nyti.ms/section/story/${i}`),
        ...links(4, (i) => `https://m.youtube.com/watch/video/${i}`),
        ...links(2, (i) => `https://rare.test/world/story/${i}`),
        'not an address',
      ]),
    ).toEqual([]);
    expect(
      linked([
        ...links(3, (i) => `https://small.test/world/story/${i}`),
        ...links(70, (i) => `https://highcountrynews.org/a/${i}`),
      ]),
    ).toEqual([]);
  });

  it('puts the most linked first, then by name', () => {
    expect(
      linked([
        ...links(3, (i) => `https://b.test/x/${i}`),
        ...links(3, (i) => `https://a.test/x/${i}`),
        ...links(4, (i) => `https://c.test/x/${i}`),
      ]).map((d) => d.host),
    ).toEqual(['c.test', 'a.test', 'b.test']);
  });
});
