import { describe, expect, it } from 'vitest';
import type { AdminAccount } from '../../data/adminApi';
import { mostlySkipped, noteFor } from './skipped';

const account = (
  linksSkipped: number,
  linkPosts: number,
  active = true,
  skippedSite: string | null = 'sho.test',
) => ({ active, linksSkipped, linkPosts, skippedSite }) as AdminAccount;
const links = (n: number, to: (i: number) => string) => Array.from({ length: n }, (_, i) => to(i));
const short = (n: number, host = 'sho.test') => links(n, (i) => `https://${host}/a${i}`);
const own = (n: number) => links(n, (i) => `https://www.grist.org/climate/${i}`);
const other = (n: number) => links(n, (i) => `https://partner.test/2026/${i}`);
const note = (list: string[], domain = 'grist.org', outlets: string[] = []) =>
  noteFor(list, domain, ['bit.ly', 'visitlink.me'], outlets);

describe('mostlySkipped (spec 123 FR-015)', () => {
  it('needs at least five links and more than half of them skipped', () => {
    expect(mostlySkipped(account(3, 5))).toBe(true);
    expect(mostlySkipped(account(4, 4))).toBe(false);
    expect(mostlySkipped(account(3, 6))).toBe(false);
    expect(mostlySkipped(account(12, 12, false))).toBe(false);
    expect(mostlySkipped(account(12, 12, true, null))).toBe(false);
  });
});

describe('noteFor (spec 123 FR-018)', () => {
  it('names a new short-link service most links use', () => {
    expect(note([...short(38), ...own(2)])).toEqual({
      kind: 'service',
      host: 'sho.test',
      count: 38,
      all: 40,
    });
  });

  it('says when most links go to other sites', () => {
    expect(note([...other(4), ...own(1)])).toEqual({ kind: 'other' });
  });

  it('says nothing about the outlet’s own links or services already followed', () => {
    expect(note(own(10))).toBeNull();
    expect(note(short(10, 'bit.ly'))).toBeNull();
    expect(note(short(10, 'newyorker.visitlink.me'))).toBeNull();
  });

  it('needs five links, more than half, and a domain', () => {
    expect(note(short(4))).toBeNull();
    expect(note([...short(5), ...own(5)])).toBeNull();
    expect(note([...other(5), ...own(5)])).toBeNull();
    expect(note([...short(3), ...short(3, 'two.test')])).toBeNull();
    expect(note(other(5), ' ')).toBeNull();
    expect(note([])).toBeNull();
  });

  it('treats a short address on another outlet’s site as that site', () => {
    expect(note(short(6), 'grist.org', ['sho.test'])).toEqual({ kind: 'other' });
  });
});
