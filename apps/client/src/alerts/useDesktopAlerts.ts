import { useEffect } from 'react';
import type { AlertsApi } from './alertsApi';
import type { KeyStore } from './device/types';

export const SHOWN_KEY = 'nr.alerts.shown';
export const POLL_MS = 2 * 60_000;
export const TITLE = 'News reader';
export const TAG = 'nr-unread';

/** The same sentence as the worker's (contracts/push-payload.md). */
export const alertText = (count: number): string =>
  `You have ${count} unread newsletter${count === 1 ? '' : 's'}`;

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

/**
 * The desktop app has no push service: while it runs it checks the reader's last alert every two
 * minutes and shows any newer one itself (research R8). The first check after install only
 * remembers where it is, so an old alert is never shown late.
 */
export function useDesktopAlerts(api: AlertsApi, on: boolean, env: DesktopAlertsEnv | null): void {
  useEffect(() => {
    if (!on || !env) return;
    let live = true;
    const check = async () => {
      const state = await api.state().catch(() => null);
      if (!live || !state?.alertsOn || !state.lastAlertAt) return;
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
  }, [api, on, env]);
}
