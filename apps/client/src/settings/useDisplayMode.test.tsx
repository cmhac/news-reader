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

describe('the E-reader switch (spec 087)', () => {
  it('is settled at once when signed out, and after the account answers when signed in', async () => {
    expect(renderHook(() => useDisplayMode(api(), false)).result.current.settled).toBe(true);
    const { result } = renderHook(() => useDisplayMode(api({ theme: async () => 'dark' }), true));
    expect(result.current.settled).toBe(false);
    await waitFor(() => expect(result.current.settled).toBe(true));
    const failing = api({ theme: vi.fn(async () => Promise.reject(new Error('x'))) });
    const failed = renderHook(() => useDisplayMode(failing, true));
    await waitFor(() => expect(failed.result.current.settled).toBe(true));
  });

  it('switches this device to E-reader once, over the account’s mode, without saving it', async () => {
    const settings = api({ theme: async () => 'dark' });
    const { result } = renderHook(() => useDisplayMode(settings, true));
    await waitFor(() => expect(result.current.settled).toBe(true));
    let switched = false;
    act(() => {
      switched = result.current.switchToEreader();
    });
    expect(switched).toBe(true);
    expect(result.current.theme).toBe('eink');
    expect(document.documentElement.getAttribute('data-mode')).toBe('eink');
    expect(localStorage.getItem('nr.ereader')).toBe('on');
    expect(localStorage.getItem(MODE_KEY)).toBe('dark');
    expect(settings.saveTheme).not.toHaveBeenCalled();
    act(() => {
      switched = result.current.switchToEreader();
    });
    expect(switched).toBe(false);
  });

  it('keeps E-reader on after a new start, whatever the account says', async () => {
    localStorage.setItem('nr.ereader', 'on');
    const { result } = renderHook(() => useDisplayMode(api({ theme: async () => 'light' }), true));
    await waitFor(() => expect(result.current.settled).toBe(true));
    expect(result.current.theme).toBe('eink');
  });

  it('undo brings back the mode chosen before and never switches again', () => {
    localStorage.setItem(MODE_KEY, 'light');
    const { result } = renderHook(() => useDisplayMode(api(), false));
    act(() => void result.current.switchToEreader());
    act(() => result.current.undoEreader());
    expect(result.current.theme).toBe('light');
    expect(localStorage.getItem('nr.ereader')).toBe('done');
    let again = true;
    act(() => {
      again = result.current.switchToEreader();
    });
    expect(again).toBe(false);
  });

  it('does not switch when E-reader is already chosen, and remembers that', () => {
    localStorage.setItem(MODE_KEY, 'eink');
    const { result } = renderHook(() => useDisplayMode(api(), false));
    let switched = true;
    act(() => {
      switched = result.current.switchToEreader();
    });
    expect(switched).toBe(false);
    expect(localStorage.getItem('nr.ereader')).toBe('done');
  });

  it('a choice in Settings ends the switch and applies as usual', () => {
    const settings = api();
    const { result } = renderHook(() => useDisplayMode(settings, false));
    act(() => void result.current.switchToEreader());
    act(() => result.current.choose('dark'));
    expect(result.current.theme).toBe('dark');
    expect(localStorage.getItem('nr.ereader')).toBe('done');
    expect(settings.saveTheme).toHaveBeenCalledWith('dark');
    act(() => result.current.choose('light'));
    expect(localStorage.getItem('nr.ereader')).toBe('done');
  });
});
