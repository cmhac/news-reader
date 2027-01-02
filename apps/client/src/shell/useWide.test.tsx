import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { setScreen, setWide } from '../test-setup';
import { isSideways, useSideways, useWide, useWideWindow } from './useWide';

afterEach(() => setScreen(null));

describe('telling a phone on its side (spec 148 FR-001)', () => {
  it.each([
    ['a Galaxy S24 Ultra on its side', [832, 384], [832, 384], true],
    ['a small phone on its side', [667, 375], [667, 375], true],
    ['an iPhone, whose screen size never turns', [390, 844], [844, 390], true],
    ['a phone on its side with the keyboard open', [832, 384], [832, 150], true],
    ['an upright phone', [384, 832], [384, 832], false],
    ['an upright phone with the keyboard open', [384, 832], [384, 340], false],
    ['a large upright phone with the keyboard open', [440, 956], [440, 400], false],
    ['half of a phone on its side', [832, 384], [410, 384], false],
    ['a tablet on its side with the keyboard open', [1180, 820], [1180, 380], false],
    ['a small tablet', [960, 600], [960, 600], false],
    ['an unfolded foldable', [841, 701], [841, 701], false],
    ['a computer window made short', [1440, 900], [900, 380], false],
  ] as const)('%s', (_name, screen, window, side) => {
    setScreen(screen, window);
    expect(isSideways()).toBe(side);
  });

  it('follows the phone as it turns, and is never the computer layout', () => {
    setWide(true);
    setScreen([384, 832], [384, 832]);
    const { result } = renderHook(() => ({
      side: useSideways(),
      wide: useWide(),
      window: useWideWindow(),
    }));
    expect(result.current).toEqual({ side: false, wide: true, window: true });
    act(() => setScreen([832, 384], [832, 384]));
    expect(result.current).toEqual({ side: true, wide: false, window: true });
    act(() => setScreen([384, 832], [384, 832]));
    expect(result.current.side).toBe(false);
  });
});
