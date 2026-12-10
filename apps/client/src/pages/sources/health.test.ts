import { describe, expect, it } from 'vitest';
import { demoAccounts } from '../../data/demoCatalogue';
import { failureLine, healthLine, needsLook, when } from './health';

const NOW = new Date('2026-12-10T19:00:00Z');
const [healthy, miami, tampa, post] = demoAccounts(NOW) as [
  ReturnType<typeof demoAccounts>[number],
  ...ReturnType<typeof demoAccounts>,
];
const T = /\d{1,2}:\d{2} [AP]M/.source;

describe('account health', () => {
  it('names the time today and the date on another day', () => {
    expect(when('2026-12-10T18:00:00Z', NOW)).toMatch(new RegExp(`^${T}$`));
    expect(when('2026-12-01T18:00:00Z', NOW)).toMatch(new RegExp(`^Dec 1, ${T}$`));
    expect(when(new Date().toISOString())).toMatch(new RegExp(`^${T}$`));
  });

  it('reads, paused, and not read yet', () => {
    expect(healthLine(healthy, NOW)).toMatch(new RegExp(`^Read ${T} · last item ${T}$`));
    expect(healthLine(post!, NOW)).toMatch(/^Paused · last item/);
    expect(healthLine({ ...healthy, lastSuccessAt: null, lastItemAt: null })).toBe('Not read yet');
    expect(healthLine({ ...healthy, active: false, lastItemAt: null })).toBe(
      'Paused · no items yet',
    );
  });

  it('shows a problem from three failures in a row or a changed handle', () => {
    expect(failureLine(healthy, NOW)).toBeNull();
    expect(failureLine(miami!, NOW)).toMatch(
      new RegExp(`^4 reads in a row failed since ${T}\\. The next pass tries again\\.$`),
    );
    expect(failureLine({ ...miami!, lastSuccessAt: null })).toBe(
      '4 reads in a row failed. The next pass tries again.',
    );
    expect(failureLine({ ...miami!, active: false })).toBeNull();
    expect(needsLook(miami!)).toBe(true);
    expect(needsLook(tampa!)).toBe(true);
    expect(needsLook(healthy)).toBe(false);
  });
});
