import { describe, expect, it } from 'vitest';
import type { AdminAccount, AdminOutlet, AdminUser } from '../../data/adminApi';
import { dayLabel, outletLine, serviceName, triageLabel, userLine } from './format';

const NOW = new Date('2026-12-15T15:00:00Z');
const outlet: AdminOutlet = {
  id: 'o',
  slug: 'o',
  name: 'O',
  homepage: 'https://o.test/',
  domain: 'o.test',
  paywalled: false,
  active: true,
  createdAt: NOW.toISOString(),
  itemCount: 0,
};
const account: AdminAccount = {
  id: 'a',
  sourceId: 'o',
  handle: 'o.test',
  did: 'did:plc:a',
  active: true,
  evidence: 'domain_handle',
  lastSuccessAt: null,
  lastItemAt: null,
  failures: 0,
  handleMovedSince: null,
};

describe('outletLine', () => {
  it('leaves out reads and stories that never happened', () => {
    expect(outletLine(outlet, [account], NOW)).toBe('1 account');
    expect(outletLine(outlet, [{ ...account, failures: 3, lastSuccessAt: null }], NOW)).toBe(
      '1 account',
    );
  });
});

describe('labels', () => {
  it('names known services and states, and passes others through', () => {
    expect(serviceName('gmail')).toBe('Newsletters · Gmail');
    expect(serviceName('other')).toBe('other');
    expect(triageLabel('fixed')).toBe('Fixed');
    expect(triageLabel('odd')).toBe('odd');
  });

  it('says Today, Yesterday or the date', () => {
    const at = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString();
    expect(dayLabel(at(0), NOW)).toBe('Today');
    expect(dayLabel(at(24), NOW)).toBe('Yesterday');
    expect(dayLabel(at(24 * 5), NOW)).toBe('Dec 10');
  });
});

describe('userLine', () => {
  // A fixed clock: the demo users' sign-ins are hours ago, which is not "today" just after midnight.
  const user: AdminUser = {
    id: 'u',
    email: 'u@example.test',
    joinedAt: '2026-12-01T12:00:00Z',
    lastSignInAt: '2026-12-15T13:00:00Z',
    outletsFollowed: 1,
    gmail: false,
    admin: false,
    owner: false,
    suspendedAt: null,
  };
  it('says today for a sign-in earlier the same day, and the date otherwise', () => {
    expect(userLine(user, NOW)).toMatch(/^Joined Dec 1 · last sign-in today \d/);
    expect(userLine({ ...user, lastSignInAt: '2026-12-10T13:00:00Z' }, NOW)).toContain(
      'last sign-in Dec 10,',
    );
    expect(userLine({ ...user, lastSignInAt: null, gmail: true }, NOW)).toBe(
      'Joined Dec 1 · never signed in · 1 outlet · Gmail connected',
    );
  });
});
