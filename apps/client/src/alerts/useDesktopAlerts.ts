import { useEffect } from 'react';
import type { AlertsApi } from './alertsApi';
import type { KeyStore } from './device/types';

export const SHOWN_KEY = 'nr.alerts.shown';
/** The last outage of trending stories this device told an administrator about (spec 141). */
export const TRENDS_KEY = 'nr.alerts.trends';
export const POLL_MS = 2 * 60_000;
export const TITLE = 'News reader';
export const TAG = 'nr-unread';
export const TRENDS_TAG = 'nr-trends';
export const TRENDS_TEXT = 'Trending stories stopped working';

/** The same sentence as the worker's (contracts/push-payload.md). */
export const alertText = (count: number): string =>
  `You have ${count} unread newsletter${count === 1 ? '' : 's'}`;

/** Asks whether trending stories have stopped working, for an administrator. */
export type TrendOutageCheck = () => Promise<{ alertedAt: string | null } | null>;

export interface DesktopAlertsEnv {
  notify: (title: string, options: NotificationOptions, onClick: () => void) => void;
  store: KeyStore;
  open: (path: string) => void;
  every?: number;
}

export function desktopAlertsEnv(open: (path: string) => void): DesktopAlertsEnv {
  return {
    notify(title, options, onClick) {
      const shown = new Notification(title, options);
      shown.onclick = () => {
        window.focus();
        onClick();
      };
    },
    store: window.localStorage,
    open,
  };
}

/** An outage's alert, once per outage. The first check only remembers one already under way. */
async function checkTrends(outage: TrendOutageCheck, env: DesktopAlertsEnv): Promise<void> {
  const now = await outage().catch(() => undefined);
  if (now === undefined) return;
  const at = now?.alertedAt ?? null;
  const shown = env.store.getItem(TRENDS_KEY);
  if (at === null) {
    if (shown === null) env.store.setItem(TRENDS_KEY, '');
    return;
  }
  if (shown === at) return;
  env.store.setItem(TRENDS_KEY, at);
  if (shown === null) return;
  env.notify(TITLE, { body: TRENDS_TEXT, tag: TRENDS_TAG }, () => env.open('/admin/outlets'));
}

/**
 * The desktop app has no push service: while it runs it checks the reader's last alert every two
 * minutes and shows any newer one itself (research R8). The first check after install only
 * remembers where it is, so an old alert is never shown late. Administrators also hear once when
 * trending stories stop working (`outage`, spec 141).
 */
export function useDesktopAlerts(
  api: AlertsApi,
  on: boolean,
  env: DesktopAlertsEnv | null,
  outage: TrendOutageCheck | null = null,
): void {
  useEffect(() => {
    if (!on || !env) return;
    let live = true;
    const check = async () => {
      const state = await api.state().catch(() => null);
      if (!live || !state?.alertsOn) return;
      if (outage) void checkTrends(outage, env);
      if (!state.lastAlertAt) return;
      const shown = env.store.getItem(SHOWN_KEY);
      if (shown === state.lastAlertAt) return;
      env.store.setItem(SHOWN_KEY, state.lastAlertAt);
      if (shown === null || !state.lastAlertCount) return;
      if (Date.parse(state.lastAlertAt) <= Date.parse(shown)) return;
      env.notify(TITLE, { body: alertText(state.lastAlertCount), tag: TAG }, () =>
        env.open('/feed'),
      );
    };
    void check();
    const timer = setInterval(() => void check(), env.every ?? POLL_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [api, on, env, outage]);
}
