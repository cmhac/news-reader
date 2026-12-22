import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LETTER_SIZES_KEY } from './textSize';
import { useLetterTextSize } from './useLetterTextSize';

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('useLetterTextSize', () => {
  it('sizes only the newsletter asked for, and leaves the app size alone', () => {
    const a = renderHook(() => useLetterTextSize('sender-a'));
    const b = renderHook(() => useLetterTextSize('sender-b'));
    expect(a.result.current).toMatchObject({ index: 1, scale: 1 });
    act(() => a.result.current.chooseIndex(3));
    expect(a.result.current).toMatchObject({ index: 3, scale: 1.45 });
    expect(b.result.current.scale).toBe(1);
    expect(window.localStorage.getItem('nr.textSize')).toBeNull();
    act(() => a.result.current.chooseIndex(9));
    expect(a.result.current.index).toBe(3);
  });

  it('follows a change made in another tab', () => {
    const { result } = renderHook(() => useLetterTextSize('sender-a'));
    window.localStorage.setItem(LETTER_SIZES_KEY, '{"sender-a":"small"}');
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: LETTER_SIZES_KEY }));
    });
    expect(result.current.scale).toBe(0.9);
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'other' }));
    });
    expect(result.current.scale).toBe(0.9);
  });

  it('still applies the size when the device refuses to store it', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    const { result } = renderHook(() => useLetterTextSize('sender-c'));
    act(() => result.current.chooseIndex(2));
    expect(result.current.scale).toBe(1.2);
  });
});
