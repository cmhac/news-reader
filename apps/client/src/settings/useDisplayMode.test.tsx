import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SettingsApi } from '../data/settingsApi';
import { MODE_KEY } from './displayMode';
import { useDisplayMode } from './useDisplayMode';

const api = (over: Partial<SettingsApi> = {}): SettingsApi => ({
  theme: vi.fn(async () => null),
  saveTheme: vi.fn(async () => undefined),
  account: vi.fn(async () => null),
  onboarding: vi.fn(async () => ({ state: 'finished' as const, step: null })),
  saveOnboarding: vi.fn(async () => undefined),
  ...over,
});

afterEach(() => {
  document.documentElement.removeAttribute('data-mode');
  localStorage.clear();
});

describe('useDisplayMode', () => {
  it('starts from the device copy and applies it', () => {
    localStorage.setItem(MODE_KEY, 'eink');
    const { result } = renderHook(() => useDisplayMode(api(), false));
    expect(result.current.theme).toBe('eink');
    expect(document.documentElement.getAttribute('data-mode')).toBe('eink');
  });

  it('follows the device when nothing was chosen', () => {
    const { result } = renderHook(() => useDisplayMode(api(), false));
    expect(result.current.theme).toBe('system');
    expect(document.documentElement.hasAttribute('data-mode')).toBe(false);
  });

  it('takes the account choice once signed in', async () => {
    localStorage.setItem(MODE_KEY, 'light');
    const { result } = renderHook(() => useDisplayMode(api({ theme: async () => 'dark' }), true));
    await waitFor(() => expect(result.current.theme).toBe('dark'));
    expect(localStorage.getItem(MODE_KEY)).toBe('dark');
  });

  it('keeps the device copy when the account has none or cannot be read', async () => {
    localStorage.setItem(MODE_KEY, 'light');
    const failing = api({ theme: vi.fn(async () => Promise.reject(new Error('x'))) });
    const { result } = renderHook(() => useDisplayMode(failing, true));
    await waitFor(() => expect(failing.theme).toHaveBeenCalled());
    expect(result.current.theme).toBe('light');
  });

  it('ignores an answer that arrives after unmounting', async () => {
    let answer: (t: 'dark') => void = () => undefined;
    const slow = api({ theme: () => new Promise((resolve) => (answer = resolve)) });
    const { unmount } = renderHook(() => useDisplayMode(slow, true));
    unmount();
    await act(async () => answer('dark'));
    expect(localStorage.getItem(MODE_KEY)).toBeNull();
  });

  it('applies, remembers and saves a choice, and says when saving failed', async () => {
    const settings = api();
    const { result } = renderHook(() => useDisplayMode(settings, true));
    act(() => result.current.choose('eink'));
    expect(document.documentElement.getAttribute('data-mode')).toBe('eink');
    expect(localStorage.getItem(MODE_KEY)).toBe('eink');
    expect(settings.saveTheme).toHaveBeenCalledWith('eink');
    expect(result.current.saveFailed).toBe(false);

    const broken = api({ saveTheme: vi.fn(async () => Promise.reject(new Error('down'))) });
    const second = renderHook(() => useDisplayMode(broken, true));
    act(() => second.result.current.choose('dark'));
    await waitFor(() => expect(second.result.current.saveFailed).toBe(true));
    expect(document.documentElement.getAttribute('data-mode')).toBe('dark');
  });
});
