import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { demoAlertsApi } from './alertsApi';
import { fakeDevice } from './device/fake';
import type { DeviceAdapter } from './device/types';
import { useAlerts } from './useAlerts';

const CHOICES = { alertsOn: true, frequency: 'few' as const, dailyTime: '08:00', badgeOn: true };

function setup(device?: Partial<DeviceAdapter>, signedIn = true) {
  window.localStorage.clear();
  const api = demoAlertsApi({ answered: false });
  const base = fakeDevice(api, window.localStorage);
  const d = { ...base, ...device } as DeviceAdapter;
  const hook = renderHook(({ s }) => useAlerts(api, d, s), { initialProps: { s: signedIn } });
  return { api, device: d, ...hook };
}

describe('useAlerts', () => {
  it('loads the state and device support once signed in', async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.support).toEqual({ kind: 'ok' });
    expect(result.current.state.answered).toBe(false);
    expect(result.current.badgeSupport).toBe('yes');
  });

  it('waits while signed out', async () => {
    const { result, rerender } = setup(undefined, false);
    await act(async () => undefined);
    expect(result.current.loaded).toBe(false);
    rerender({ s: true });
    await waitFor(() => expect(result.current.loaded).toBe(true));
  });

  it('saves and answers, and says when it failed', async () => {
    const { result, api } = setup();
    await waitFor(() => expect(result.current.loaded).toBe(true));
    await act(() => result.current.save(CHOICES));
    expect(result.current.state).toMatchObject(CHOICES);
    await act(() => result.current.answer({ ...CHOICES, alertsOn: false }));
    expect(result.current.state).toMatchObject({ alertsOn: false, answered: true });
    api.save = () => Promise.reject(new Error('down'));
    await act(async () => {
      await expect(result.current.save(CHOICES)).rejects.toThrow('down');
    });
    expect(result.current.failed).toBe(true);
  });

  it('shows a change at once and goes back to the saved choices when the save fails', async () => {
    const { result, api } = setup();
    await waitFor(() => expect(result.current.loaded).toBe(true));
    await act(() => result.current.save(CHOICES));
    let fail: (error: Error) => void = () => undefined;
    api.save = () => new Promise((_, reject) => (fail = reject));
    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = result.current.save({ ...CHOICES, frequency: 'daily' }).catch(() => undefined);
    });
    expect(result.current.state.frequency).toBe('daily');
    await act(async () => {
      fail(new Error('down'));
      await pending;
    });
    expect(result.current.state).toMatchObject(CHOICES);
    expect(result.current.failed).toBe(true);
  });

  it('enables and disables this device', async () => {
    const { result, device } = setup();
    await waitFor(() => expect(result.current.loaded).toBe(true));
    await act(async () => {
      expect(await result.current.enableDevice()).toBe('granted');
    });
    expect(result.current.registered).toBe(true);
    await act(() => result.current.disableDevice());
    expect(result.current.registered).toBe(false);
    await act(() => result.current.setBadge(2));
    expect((device as ReturnType<typeof fakeDevice>).badges).toEqual([2]);
  });

  it('treats a failing device as refused or unavailable', async () => {
    const { result } = setup({
      support: () => Promise.reject(new Error('x')),
      enable: () => Promise.reject(new Error('x')),
      refresh: () => Promise.reject(new Error('x')),
    });
    await waitFor(() =>
      expect(result.current.support).toEqual({ kind: 'unavailable', reason: 'no-push' }),
    );
    await act(async () => {
      expect(await result.current.enableDevice()).toBe('denied');
    });
    expect(result.current.support).toBeNull();
  });

  it('keeps defaults when the state cannot be read, and ignores answers after unmount', async () => {
    const api = demoAlertsApi();
    api.state = () => Promise.reject(new Error('down'));
    const device = fakeDevice(api, window.localStorage);
    const { result, unmount } = renderHook(() => useAlerts(api, device, true));
    await act(async () => undefined);
    expect(result.current.loaded).toBe(false);
    const save = result.current.save;
    const failing = result.current.answer;
    const enable = result.current.enableDevice;
    const disable = result.current.disableDevice;
    unmount();
    await save(CHOICES);
    api.answer = () => Promise.reject(new Error('x'));
    await expect(failing(CHOICES)).rejects.toThrow('x');
    await enable();
    await disable();
  });

  it('drops late answers from a previous sign-in', async () => {
    let finish: (v: unknown) => void = () => undefined;
    const api = demoAlertsApi();
    api.state = () => new Promise((r) => (finish = r)) as never;
    const device = fakeDevice(api, window.localStorage);
    const slow = { ...device, support: () => new Promise<never>(() => undefined) };
    const { result, rerender } = renderHook(({ s }) => useAlerts(api, slow, s), {
      initialProps: { s: true },
    });
    rerender({ s: false });
    await act(async () => finish({ ...CHOICES }));
    expect(result.current.loaded).toBe(false);
    const failing = { ...device, support: vi.fn(() => Promise.reject(new Error('x'))) };
    const second = renderHook(({ s }) => useAlerts(api, failing, s), { initialProps: { s: true } });
    second.rerender({ s: false });
    await act(async () => undefined);
    expect(second.result.current.support).toBeNull();
  });
});
