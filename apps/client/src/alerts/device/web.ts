import type { AlertsApi } from '../alertsApi';
import { deviceKey, registration, type DeviceAdapter, type KeyStore } from './types';

/** The parts of the browser the web adapter uses, so tests can stand in for them. */
export interface WebEnv {
  navigator: Navigator;
  /** Absent when the browser has no Notification API. */
  notification: Pick<typeof Notification, 'permission' | 'requestPermission'> | undefined;
  pushManager: boolean;
  /** Running as an installed (Home Screen) web app. */
  standalone: boolean;
  ios: boolean;
  vapidKey: string | undefined;
  store: KeyStore;
}

export function browserEnv(
  win: Window = window,
  vapidKey: string | undefined = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined,
): WebEnv {
  const nav = win.navigator;
  return {
    navigator: nav,
    notification:
      'Notification' in win ? (win as Window & typeof globalThis).Notification : undefined,
    pushManager: 'PushManager' in win,
    standalone:
      win.matchMedia?.('(display-mode: standalone)').matches === true ||
      (nav as Navigator & { standalone?: boolean }).standalone === true,
    ios:
      /iPhone|iPad|iPod/.test(nav.userAgent) ||
      (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1),
    vapidKey: vapidKey || undefined,
    store: win.localStorage,
  };
}

/** The VAPID public key (base64url) as the bytes `pushManager.subscribe` wants. */
export function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const padded = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const text = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
  const bytes = new Uint8Array(new ArrayBuffer(text.length));
  for (let i = 0; i < text.length; i += 1) bytes[i] = text.charCodeAt(i);
  return bytes;
}

type BadgeNavigator = Navigator & {
  setAppBadge?: (n?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

/** Browsers and Home Screen web apps: Web Push through the service worker (research R1, R2). */
export function webDevice(api: AlertsApi, env: WebEnv): DeviceAdapter {
  const marked = registration(env.store);
  const subscription = async (create: boolean) => {
    const ready = await env.navigator.serviceWorker.ready;
    const current = await ready.pushManager.getSubscription();
    if (current || !create) return current;
    return ready.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(env.vapidKey as string),
    });
  };
  const register = async () => {
    const sub = (await subscription(true)) as PushSubscription;
    const json = sub.toJSON();
    await api.registerDevice({
      deviceKey: deviceKey(env.store),
      platform: 'web',
      endpoint: json.endpoint ?? sub.endpoint,
      p256dh: json.keys?.p256dh ?? null,
      auth: json.keys?.auth ?? null,
    });
    marked.set(true);
  };
  const badge = env.navigator as BadgeNavigator;
  return {
    async support() {
      if (env.ios && !env.standalone) return { kind: 'home-screen-needed' };
      if (!env.notification || !env.pushManager || !('serviceWorker' in env.navigator)) {
        return { kind: 'unavailable', reason: 'no-push' };
      }
      if (!env.vapidKey) return { kind: 'unavailable', reason: 'not-configured' };
      if (env.notification.permission === 'denied') return { kind: 'blocked' };
      return { kind: 'ok' };
    },
    async enable() {
      const answer = await env.notification?.requestPermission();
      if (answer !== 'granted') return 'denied';
      await register();
      return 'granted';
    },
    async disable() {
      const sub = await subscription(false).catch(() => null);
      await sub?.unsubscribe().catch(() => false);
      marked.set(false);
      await api.removeDevice(deviceKey(env.store));
    },
    async refresh() {
      if (!marked.get()) return;
      if (env.notification?.permission === 'granted' && env.vapidKey) await register();
      else {
        marked.set(false);
        await api.removeDevice(deviceKey(env.store));
      }
    },
    registered: () => marked.get(),
    badgeSupport: () => (env.standalone && typeof badge.setAppBadge === 'function' ? 'yes' : 'no'),
    async setBadge(count) {
      if (!env.standalone || typeof badge.setAppBadge !== 'function') return;
      try {
        if (count > 0) await badge.setAppBadge(count);
        else await badge.clearAppBadge?.();
      } catch {
        // The badge is a convenience; a browser that refuses it changes nothing else.
      }
    },
  };
}
