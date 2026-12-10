import { describe, expect, it } from 'vitest';
import { firstSeenLabel, reasonLabel, senderName } from './labels';

describe('sender labels', () => {
  it('maps how the worker found a sender to plain words', () => {
    expect(reasonLabel('substack')).toBe('Substack');
    expect(reasonLabel('beehiiv')).toBe('beehiiv');
    expect(reasonLabel('address')).toBe('Newsletter address');
    expect(reasonLabel('keyword')).toBe('Says newsletter');
    expect(reasonLabel('other')).toBe('Mailing list');
  });

  it('says when a sender was first seen, relative to now', () => {
    const now = new Date('2026-12-10T19:00:00Z');
    const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();
    expect(firstSeenLabel(ago(0.5), now)).toBe('Just now');
    expect(firstSeenLabel(ago(1), now)).toBe('1 minute ago');
    expect(firstSeenLabel(ago(45), now)).toBe('45 minutes ago');
    expect(firstSeenLabel(ago(60), now)).toBe('1 hour ago');
    expect(firstSeenLabel(ago(5 * 60), now)).toBe('5 hours ago');
    expect(firstSeenLabel(ago(26 * 60), now)).toBe('Yesterday');
    expect(firstSeenLabel(ago(3 * 24 * 60), now)).toBe('3 days ago');
    expect(firstSeenLabel(ago(9 * 24 * 60), now)).toBe('December 1');
    expect(firstSeenLabel('2025-11-02T12:00:00Z', now)).toBe('November 2, 2025');
  });

  it('names a sender by its display name, or its address when it has none', () => {
    expect(senderName({ display_name: 'PBS', address: 'a@pbs.org' })).toBe('PBS');
    expect(senderName({ display_name: '  ', address: 'a@pbs.org' })).toBe('a@pbs.org');
    expect(senderName({ display_name: null, address: 'a@pbs.org' })).toBe('a@pbs.org');
  });
});
