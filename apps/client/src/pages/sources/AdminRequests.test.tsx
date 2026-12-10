import { describe, expect, it } from 'vitest';
import { whoAsked } from './AdminRequests';

const NOW = new Date(2026, 11, 10, 15, 0);
const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 5).toISOString();

describe('whoAsked', () => {
  it('names one reader with the time, or counts several', () => {
    const one = {
      domain: 'a.test',
      names: ['A'],
      notes: [],
      askers: [{ email: 'a@x.test', at: at(10, 9) }],
    };
    expect(whoAsked(one, NOW)).toBe('a@x.test, today 9:05 AM');
    const two = {
      ...one,
      askers: [...one.askers, { email: 'b@x.test', at: at(9, 15) }],
    };
    expect(whoAsked(two, NOW)).toBe(
      '2 readers asked: a@x.test, today 9:05 AM; b@x.test, Dec 9, 3:05 PM',
    );
  });
});
