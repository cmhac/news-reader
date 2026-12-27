import { describe, expect, it } from 'vitest';
import type { AdminAccount, AdminOutlet, AdminUser } from '../../data/adminApi';
import type { AdminInvitation } from '../../data/invitations';
import {
  attention,
  dayLabel,
  invitationLine,
  outletLine,
  serviceName,
  triageLabel,
  userLine,
} from './format';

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
  shortLinks: [],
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
  linkPosts: 0,
  linksSkipped: 0,
  skippedSite: null,
  siteCheck: null,
};

describe('outletLine', () => {
  it('leaves out reads and stories that never happened', () => {
    expect(outletLine(outlet, [account], NOW)).toBe('1 account');
    expect(outletLine(outlet, [{ ...account, failures: 3, lastSuccessAt: null }], NOW)).toBe(
      '1 account',
    );
  });
});

describe('attention (spec 123)', () => {
  const skipping = { ...account, lastSuccessAt: '2026-12-15T14:50:00Z', linkPosts: 12 };
  const most = { ...skipping, linksSkipped: 12, skippedSite: 'sho.test' };

  it('marks an outlet whose links are mostly skipped, and keeps its normal line', () => {
    expect(attention(outlet, [skipping])).toBeNull();
    expect(attention(outlet, [skipping, most])).toBe('Most stories skipped');
    expect(outletLine(outlet, [most], NOW)).toMatch(/^1 account · read /);
  });

  it('shows a more urgent problem first, and nothing for a paused outlet or account', () => {
    expect(attention(outlet, [most, { ...account, handleMovedSince: NOW.toISOString() }])).toBe(
      'Handle moved',
    );
    expect(attention(outlet, [{ ...most, failures: 3 }])).toBe('3 reads failed in a row');
    expect(attention(outlet, [{ ...most, active: false }])).toBe('Not read: no active account');
    expect(attention({ ...outlet, active: false }, [most])).toBeNull();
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
  const user: AdminUser = {
    id: 'u',
    email: 'u@example.com',
    joinedAt: '2026-12-01T12:00:00Z',
    lastSignInAt: null,
    outletsFollowed: 1,
    gmail: false,
    admin: false,
    owner: false,
    suspendedAt: null,
  };

  // Fixed clock so the result never depends on the hour the suite runs (the demo data's
  // sign-ins are a few hours old, which crosses midnight shortly after 00:00).
  it('says today for a sign-in earlier the same day', () => {
    const line = userLine({ ...user, lastSignInAt: '2026-12-15T12:00:00Z' }, NOW);
    expect(line).toContain('last sign-in today ');
  });

  it('gives the day for an older sign-in', () => {
    const line = userLine({ ...user, lastSignInAt: '2026-12-10T12:00:00Z' }, NOW);
    expect(line).toContain('last sign-in ');
    expect(line).not.toContain('today');
  });
});

describe('invitationLine (spec 096)', () => {
  const clock = new Date(2026, 11, 17, 20, 0);
  const local = (day: number, hour = 18, minute = 10) =>
    new Date(2026, 11, day, hour, minute).toISOString();
  const base: AdminInvitation = {
    id: 'i',
    email: 'maya@example.com',
    invitedByEmail: 'me@example.com',
    invitedAt: local(17),
    expiresAt: new Date(2027, 0, 16, 18, 10).toISOString(),
    lastSentAt: local(17),
    sendFailed: false,
    acceptedAt: null,
    state: 'waiting',
  };

  it('says who invited, when, whether the email went and until when it works', () => {
    expect(invitationLine(base, 'me@example.com', clock)).toBe(
      'Invited by you today 6:10 PM · email sent · works until Jan 16',
    );
    expect(
      invitationLine(
        { ...base, invitedByEmail: 'sam@example.com', invitedAt: local(15) },
        'x',
        clock,
      ),
    ).toBe('Invited by sam@example.com Dec 15 · email sent · works until Jan 16');
    expect(invitationLine({ ...base, invitedByEmail: null, sendFailed: true }, 'x', clock)).toBe(
      'Invited by an admin who has left today 6:10 PM · works until Jan 16',
    );
    expect(invitationLine({ ...base, lastSentAt: null }, 'x', clock)).not.toContain('email sent');
  });

  it('says when it expired or was accepted', () => {
    expect(
      invitationLine(
        { ...base, state: 'expired', invitedAt: local(1), expiresAt: local(10) },
        'me@example.com',
        clock,
      ),
    ).toBe('Invited by you Dec 1 · expired Dec 10');
    expect(invitationLine({ ...base, acceptedAt: local(16), state: 'accepted' }, 'x', clock)).toBe(
      'Accepted Dec 16',
    );
  });
});
