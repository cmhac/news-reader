import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fakeAlerts } from '../../tests/alerts';
import { useAppBadge } from './useAppBadge';
import type { Alerts } from './useAlerts';

describe('useAppBadge (spec 102 US4)', () => {
  it('follows the count while on, and clears when turned off', () => {
    const on = fakeAlerts({}, { badgeOn: true });
    const { rerender } = renderHook(({ a, n }) => useAppBadge(a, n), {
      initialProps: { a: on as Alerts | null, n: null as number | null },
    });
    expect(on.setBadge).not.toHaveBeenCalled();
    rerender({ a: on, n: 3 });
    rerender({ a: on, n: 3 });
    rerender({ a: on, n: 0 });
    expect(on.setBadge).toHaveBeenNthCalledWith(1, 3);
    expect(on.setBadge).toHaveBeenNthCalledWith(2, 0);
    rerender({ a: on, n: 2 });
    const off = { ...on, state: { ...on.state, badgeOn: false } };
    rerender({ a: off, n: 2 });
    expect(on.setBadge).toHaveBeenLastCalledWith(0);
    expect(on.setBadge).toHaveBeenCalledTimes(4);
  });

  it('never touches a badge that was never on, or without alerts', () => {
    const off = fakeAlerts();
    renderHook(() => useAppBadge(off, 4));
    expect(off.setBadge).not.toHaveBeenCalled();
    renderHook(() => useAppBadge(null, 4));
  });
});
