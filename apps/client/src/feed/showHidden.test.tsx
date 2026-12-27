import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { demoFeedApi } from '../data/demoApi';
import { useShowHidden } from './showHidden';

describe('Show hidden items (spec 122 FR-012)', () => {
  it('is off at first and shared by every screen of one run', () => {
    const feed = demoFeedApi(new Date('2026-12-10T19:00:00Z'));
    const settings = renderHook(() => useShowHidden(feed));
    const screen = renderHook(() => useShowHidden(feed));
    expect(settings.result.current[0]).toBe(false);
    act(() => settings.result.current[1](true));
    expect(screen.result.current[0]).toBe(true);
    settings.unmount();
    const again = renderHook(() => useShowHidden(feed));
    expect(again.result.current[0]).toBe(true);
    act(() => again.result.current[1](false));
    expect(again.result.current[0]).toBe(false);
  });

  it('starts off again for a new run', () => {
    const feed = demoFeedApi(new Date('2026-12-10T19:00:00Z'));
    expect(renderHook(() => useShowHidden(feed)).result.current[0]).toBe(false);
  });
});
