import { describe, expect, it } from 'vitest';
import { realClock, UnitBudget } from './budget';

describe('UnitBudget', () => {
  it('records units that fit and says how long to wait for the rest', () => {
    const budget = new UnitBudget(100, 1_000);
    expect(budget.tryTake(60, 0)).toBe(0);
    expect(budget.tryTake(30, 200)).toBe(0);
    expect(budget.tryTake(20, 500)).toBe(500);
    expect(budget.tryTake(20, 1_000)).toBe(0);
  });

  it('cannot help a request bigger than the whole budget', () => {
    expect(new UnitBudget(10, 1_000).tryTake(11, 0)).toBe(Infinity);
  });
});

describe('realClock', () => {
  it('sleeps, and wakes early when stopped', async () => {
    const before = realClock.now();
    await realClock.sleep(5, new AbortController().signal);
    expect(realClock.now()).toBeGreaterThanOrEqual(before);
    const stop = new AbortController();
    const sleeping = realClock.sleep(60_000, stop.signal);
    stop.abort();
    await expect(sleeping).resolves.toBeUndefined();
  });
});
