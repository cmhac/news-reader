import { describe, expect, it } from 'vitest';
import { when } from './when';

const NOW = new Date('2026-12-10T19:00:00Z');
const T = /\d{1,2}:\d{2} [AP]M/.source;

describe('when', () => {
  it('names the time today and the date on another day', () => {
    expect(when('2026-12-10T18:00:00Z', NOW)).toMatch(new RegExp(`^${T}$`));
    expect(when('2026-12-01T18:00:00Z', NOW)).toMatch(new RegExp(`^Dec 1, ${T}$`));
    expect(when(new Date().toISOString())).toMatch(new RegExp(`^${T}$`));
  });
});
