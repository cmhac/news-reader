import type { AlertsApi } from '../alertsApi';
import { deviceKey, registration, type DeviceAdapter, type KeyStore } from './types';

/** What the desktop app's preload exposes (apps/desktop/src/preload.ts). */
export interface DesktopBridge {
  setBadge(count: number): Promise<boolean>;
  badgeSupported: boolean;
}

export interface DesktopEnv {
  notification: Pick<typeof Notification, 'permission' | 'requestPermission'> | undefined;
  bridge: DesktopBridge | undefined;
  store: KeyStore;
}

export function desktopEnv(win: Window = window): DesktopEnv {
  return {
    notification:
      'Notification' in win ? (win as Window & typeof globalThis).Notification : undefined,
    bridge: (win as Window & { newsReader?: DesktopBridge }).newsReader,
    store: win.localStorage,
  };
}

/**
 * The desktop app: no push service. Its row (no address) says this computer wants alerts; while
 * the app runs it watches the reader's last alert and shows it itself (research R8).
 */
export function desktopDevice(api: AlertsApi, env: DesktopEnv): DeviceAdapter {
  const marked = registration(env.store);
  const register = async () => {
    await api.registerDevice({
      deviceKey: deviceKey(env.store),
      platform: 'desktop',
      endpoint: null,
    });
    marked.set(true);
  };
  return {
    async support() {
      if (!env.notification) return { kind: 'unavailable', reason: 'no-push' };
      return env.notification.permission === 'denied' ? { kind: 'blocked' } : { kind: 'ok' };
    },
    async enable() {
      if ((await env.notification?.requestPermission()) !== 'granted') return 'denied';
      await register();
      return 'granted';
    },
    async disable() {
      marked.set(false);
      await api.removeDevice(deviceKey(env.store));
    },
    async refresh() {
      if (!marked.get()) return;
      if (env.notification?.permission === 'granted') await register();
      else {
        marked.set(false);
        await api.removeDevice(deviceKey(env.store));
      }
    },
    registered: () => marked.get(),
    badgeSupport: () => (env.bridge?.badgeSupported ? 'while-open' : 'no'),
    async setBadge(count) {
      try {
        await env.bridge?.setBadge(Math.max(0, count));
      } catch {
        // The badge is a convenience.
      }
    },
  };
}
