import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TEXT_SIZE_KEY } from './textSize';
import { setTextSize, useTextSize, startTextSize } from './useTextSize';

afterEach(() => {
  window.localStorage.clear();
  setTextSize('default');
});

describe('useTextSize', () => {
  it('starts at default', () => {
    const { result } = renderHook(() => useTextSize());
    expect(result.current.key).toBe('default');
    expect(result.current.scale).toBe(1);
    expect(result.current.index).toBe(1);
  });

  it('choosing a step saves it on the device and scales the page root', () => {
    const { result } = renderHook(() => useTextSize());
    act(() => result.current.choose('xlarge'));
    expect(result.current.key).toBe('xlarge');
    expect(window.localStorage.getItem(TEXT_SIZE_KEY)).toBe('xlarge');
    expect(document.documentElement.style.getPropertyValue('--nr-text-scale')).toBe('1.45');
  });

  it('two users of the hook share one value', () => {
    const a = renderHook(() => useTextSize());
    const b = renderHook(() => useTextSize());
    act(() => a.result.current.chooseIndex(0));
    expect(b.result.current.key).toBe('small');
  });

  it('follows a change made in another tab', () => {
    const { result } = renderHook(() => useTextSize());
    window.localStorage.setItem(TEXT_SIZE_KEY, 'large');
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: TEXT_SIZE_KEY, newValue: 'large' }));
    });
    expect(result.current.key).toBe('large');
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'other', newValue: 'x' }));
    });
    expect(result.current.key).toBe('large');
  });

  it('startTextSize applies the stored size and never reads an account', () => {
    window.localStorage.setItem(TEXT_SIZE_KEY, 'small');
    startTextSize();
    expect(document.documentElement.style.getPropertyValue('--nr-text-scale')).toBe('0.9');
    const { result } = renderHook(() => useTextSize());
    expect(result.current.key).toBe('small');
  });
});
