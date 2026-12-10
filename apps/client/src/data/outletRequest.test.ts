import { describe, expect, it } from 'vitest';
import { bareDomain, checkRequest, groupRequests, NOT_A_SITE } from './outletRequest';

describe('bareDomain', () => {
  it('keeps only the bare web domain, like the database', () => {
    expect(bareDomain(' HTTPS://www.Four.test:443/news?x=1#top ')).toBe('four.test');
    expect(bareDomain('four.test.')).toBe('four.test');
    expect(bareDomain('www.latimes.com/')).toBe('latimes.com');
    expect(bareDomain('')).toBe('');
  });
});

describe('checkRequest', () => {
  it('needs a name and a web address, within the limits', () => {
    expect(checkRequest('', 'four.test', '')).toBe('Type the outlet’s name.');
    expect(checkRequest('x'.repeat(121), 'four.test', '')).toBe(
      'Keep the name under 120 characters.',
    );
    expect(checkRequest('Four', 'not a site', '')).toBe(NOT_A_SITE);
    expect(checkRequest('Four', `${'a'.repeat(300)}.test`, '')).toBe(NOT_A_SITE);
    expect(checkRequest('Four', 'four.test', 'n'.repeat(501))).toBe(
      'Keep the note under 500 characters.',
    );
    expect(checkRequest(' Four ', 'https://four.test/', 'why')).toBeNull();
  });
});

describe('groupRequests', () => {
  it('groups waiting requests by website, newest first', () => {
    const row = (
      id: string,
      domain: string,
      name: string,
      email: string,
      at: string,
      note: string | null = null,
    ) => ({
      id,
      domain,
      name,
      website: domain,
      note,
      email,
      createdAt: at,
    });
    const groups = groupRequests([
      row('1', 'four.test', 'Four', 'a@x.test', '2026-12-09T10:00:00Z', 'texas'),
      row('2', 'five.test', 'Five', 'b@x.test', '2026-12-10T08:00:00Z'),
      row('3', 'four.test', 'Four Daily', 'b@x.test', '2026-12-10T09:00:00Z', 'texas'),
      row('4', 'four.test', 'Four', 'c@x.test', '2026-12-08T09:00:00Z'),
    ]);
    expect(groups.map((g) => g.domain)).toEqual(['four.test', 'five.test']);
    expect(groups[0]).toEqual({
      domain: 'four.test',
      names: ['Four Daily', 'Four'],
      notes: ['texas'],
      askers: [
        { email: 'b@x.test', at: '2026-12-10T09:00:00Z' },
        { email: 'a@x.test', at: '2026-12-09T10:00:00Z' },
        { email: 'c@x.test', at: '2026-12-08T09:00:00Z' },
      ],
    });
  });
});
