import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { demoAlertsApi } from './alertsApi';
import {
  alertText,
  desktopAlertsEnv,
  SHOWN_KEY,
  TRENDS_KEY,
  useDesktopAlerts,
  type TrendOutageCheck,
} from './useDesktopAlerts';

afterEach(() => {
  vi.useRealTimers();
  window.localStorage.clear();
});

function env() {
  const shown: { title: string; options: NotificationOptions; click: () => void }[] = [];
  const open = vi.fn();
  return {
    shown,
    open,
    e: {
      notify: (title: string, options: NotificationOptions, click: () => void) =>
        shown.push({ title, options, click }),
      store: window.localStorage,
      open,
      every: 1000,
    },
  };
}

describe('useDesktopAlerts (research R8)', () => {
  it('only remembers the first alert it sees, then shows newer ones', async () => {
    vi.useFakeTimers();
    const api = demoAlertsApi({
      alertsOn: true,
      lastAlertAt: '2026-12-18T12:00:00Z',
      lastAlertCount: 2,
    });
    const t = env();
    renderHook(() => useDesktopAlerts(api, true, t.e));
    await act(async () => undefined);
    expect(t.shown).toHaveLength(0);
    expect(window.localStorage.getItem(SHOWN_KEY)).toBe('2026-12-18T12:00:00Z');
    await api.save({ alertsOn: true, frequency: 'arrival', dailyTime: '08:00', badgeOn: false });
    (api as unknown as { state: () => Promise<unknown> }).state = async () => ({
      alertsOn: true,
      lastAlertAt: '2026-12-18T13:00:00Z',
      lastAlertCount: 3,
    });
    await act(async () => vi.advanceTimersByTime(1000));
    expect(t.shown[0]).toMatchObject({
      title: 'News reader',
      options: { body: 'You have 3 unread newsletters', tag: 'nr-unread' },
    });
    t.shown[0]?.click();
    expect(t.open).toHaveBeenCalledWith('/feed');
    await act(async () => vi.advanceTimersByTime(1000));
    expect(t.shown).toHaveLength(1);
  });

  it('ignores older, empty or turned-off alerts and read failures', async () => {
    window.localStorage.setItem(SHOWN_KEY, '2026-12-18T13:00:00Z');
    const answers = [
      { alertsOn: true, lastAlertAt: '2026-12-18T12:00:00Z', lastAlertCount: 2 },
      { alertsOn: true, lastAlertAt: '2026-12-18T14:00:00Z', lastAlertCount: null },
      { alertsOn: false, lastAlertAt: '2026-12-18T15:00:00Z', lastAlertCount: 1 },
      { alertsOn: true, lastAlertAt: null, lastAlertCount: 1 },
    ];
    for (const answer of answers) {
      const api = demoAlertsApi();
      api.state = async () => answer as never;
      const t = env();
      const { unmount } = renderHook(() => useDesktopAlerts(api, true, t.e));
      await act(async () => undefined);
      expect(t.shown).toHaveLength(0);
      unmount();
    }
    const failing = demoAlertsApi();
    failing.state = () => Promise.reject(new Error('down'));
    const t = env();
    renderHook(() => useDesktopAlerts(failing, true, t.e));
    await act(async () => undefined);
    expect(t.shown).toHaveLength(0);
  });

  it('does nothing when off or outside the desktop app, and stops on unmount', async () => {
    const api = demoAlertsApi();
    const spy = vi.spyOn(api, 'state');
    renderHook(() => useDesktopAlerts(api, false, env().e));
    renderHook(() => useDesktopAlerts(api, true, null));
    const standard = { ...env().e, every: undefined };
    renderHook(() => useDesktopAlerts(demoAlertsApi(), true, standard)).unmount();
    expect(spy).not.toHaveBeenCalled();
    let finish: (v: unknown) => void = () => undefined;
    api.state = () => new Promise((r) => (finish = r)) as never;
    const t = env();
    const { unmount } = renderHook(() => useDesktopAlerts(api, true, t.e));
    unmount();
    await act(async () => finish({ alertsOn: true, lastAlertAt: 'x', lastAlertCount: 1 }));
    expect(window.localStorage.getItem(SHOWN_KEY)).toBeNull();
  });

  it('tells an administrator once per outage of trending stories (spec 141)', async () => {
    vi.useFakeTimers();
    const outage = vi.fn<TrendOutageCheck>().mockResolvedValue(null);
    const api = demoAlertsApi({ alertsOn: true });
    const t = env();
    const again = () => act(async () => vi.advanceTimersByTime(1000));
    renderHook(() => useDesktopAlerts(api, true, t.e, outage));
    await act(async () => undefined);
    await again();
    outage.mockRejectedValueOnce(new Error('down'));
    await again();
    outage.mockResolvedValue({ alertedAt: null });
    await again();
    expect(t.shown).toHaveLength(0);
    outage.mockResolvedValue({ alertedAt: '2026-12-29T15:00:00Z' });
    await again();
    await again();
    expect(t.shown).toHaveLength(1);
    expect(t.shown[0]).toMatchObject({
      options: { body: 'Trending stories stopped working', tag: 'nr-trends' },
    });
    t.shown[0]?.click();
    expect(t.open).toHaveBeenCalledWith('/admin/outlets');
  });

  it('only remembers an outage that was there before its first check', async () => {
    const outage = async () => ({ alertedAt: '2026-12-29T15:00:00Z' });
    const api = demoAlertsApi({ alertsOn: true });
    const t = env();
    renderHook(() => useDesktopAlerts(api, true, t.e, outage));
    await act(async () => undefined);
    expect(t.shown).toHaveLength(0);
    expect(window.localStorage.getItem(TRENDS_KEY)).toBe('2026-12-29T15:00:00Z');
  });

  it('says the count, and the real notifier focuses the app and opens the feed', () => {
    expect(alertText(1)).toBe('You have 1 unread newsletter');
    const made: { onclick: (() => void) | null }[] = [];
    vi.stubGlobal(
      'Notification',
      vi.fn(function (this: { onclick: (() => void) | null }) {
        this.onclick = null;
        made.push(this);
      }),
    );
    const focus = vi.spyOn(window, 'focus').mockImplementation(() => undefined);
    const open = vi.fn();
    const e = desktopAlertsEnv(open);
    expect(e.store).toBe(window.localStorage);
    const click = vi.fn();
    e.notify('News reader', { body: 'x' }, click);
    made[0]?.onclick?.();
    expect(focus).toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
