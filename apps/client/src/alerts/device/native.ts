import { Badge } from '@capawesome/capacitor-badge';
import { PushNotifications } from '@capacitor/push-notifications';
import type { AlertsApi } from '../alertsApi';
import { deviceKey, registration, type DeviceAdapter, type KeyStore } from './types';

export type PushPlugin = Pick<
  typeof PushNotifications,
  'checkPermissions' | 'requestPermissions' | 'register' | 'unregister' | 'addListener'
>;
export type BadgePlugin = Pick<
  typeof Badge,
  'set' | 'clear' | 'isSupported' | 'checkPermissions' | 'requestPermissions'
>;

export interface NativeEnv {
  push: PushPlugin;
  badge: BadgePlugin;
  store: KeyStore;
  /** Whether this build carries Firebase settings (`/push-config.json`, written by the device build). */
  firebase: () => Promise<boolean>;
  /** Opens a route in the app; a tapped alert opens the feed, or Admin when trends fail. */
  open: (path: string) => void;
  /** How long to wait for Firebase to hand over a token. */
  timeoutMs?: number;
}

export async function hasFirebase(fetcher: typeof fetch = fetch): Promise<boolean> {
  try {
    const response = await fetcher('/push-config.json', { cache: 'no-store' });
    if (!response.ok) return false;
    return ((await response.json()) as { fcm?: unknown }).fcm === true;
  } catch {
    return false;
  }
}

export function nativeEnv(store: KeyStore, open: (path: string) => void): NativeEnv {
  return { push: PushNotifications, badge: Badge, store, firebase: () => hasFirebase(), open };
}

/** Sets or clears the icon number with the badge plugin; asks permission where iOS needs it. */
async function setNativeBadge(badge: BadgePlugin, count: number): Promise<void> {
  try {
    if (count <= 0) {
      await badge.clear();
      return;
    }
    if (!(await badge.isSupported()).isSupported) return;
    let { display } = await badge.checkPermissions();
    if (display === 'prompt' || display === 'prompt-with-rationale') {
      display = (await badge.requestPermissions()).display;
    }
    if (display === 'granted') await badge.set({ count });
  } catch {
    // The badge is a convenience; a launcher that refuses it changes nothing else.
  }
}

/** The Android app: Firebase Cloud Messaging through the Capacitor push plugin (research R5). */
export function androidDevice(api: AlertsApi, env: NativeEnv): DeviceAdapter {
  const marked = registration(env.store);
  let listening = false;
  const listen = () => {
    if (listening) return;
    listening = true;
    void env.push.addListener('pushNotificationActionPerformed', (action) => {
      const data = action.notification.data as { kind?: unknown } | undefined;
      env.open(data?.kind === 'trends_failing' ? '/admin/outlets' : '/feed');
    });
  };
  const register = () =>
    new Promise<void>((resolve, reject) => {
      const handles: Promise<{ remove: () => Promise<void> }>[] = [];
      const done = (fn: () => void) => {
        clearTimeout(timer);
        for (const h of handles) void h.then((x) => x.remove());
        fn();
      };
      const timer = setTimeout(
        () => done(() => reject(new Error('No answer from Firebase'))),
        env.timeoutMs ?? 15_000,
      );
      handles.push(
        env.push.addListener('registration', (token) => {
          done(() => {
            api
              .registerDevice({
                deviceKey: deviceKey(env.store),
                platform: 'android',
                endpoint: token.value,
              })
              .then(() => {
                marked.set(true);
                resolve();
              }, reject);
          });
        }),
        env.push.addListener('registrationError', (error) =>
          done(() => reject(new Error(error.error))),
        ),
      );
      env.push.register().catch((error: unknown) => done(() => reject(error as Error)));
    });
  return {
    async support() {
      if (!(await env.firebase())) return { kind: 'unavailable', reason: 'not-configured' };
      listen();
      const { receive } = await env.push.checkPermissions();
      return receive === 'denied' ? { kind: 'blocked' } : { kind: 'ok' };
    },
    async enable() {
      const { receive } = await env.push.requestPermissions();
      if (receive !== 'granted') return 'denied';
      listen();
      await register();
      return 'granted';
    },
    async disable() {
      marked.set(false);
      await env.push.unregister().catch(() => undefined);
      await api.removeDevice(deviceKey(env.store));
    },
    async refresh() {
      if (!marked.get() || !(await env.firebase())) return;
      listen();
      const { receive } = await env.push.checkPermissions();
      if (receive === 'granted') await register();
      else {
        marked.set(false);
        await api.removeDevice(deviceKey(env.store));
      }
    },
    registered: () => marked.get(),
    badgeSupport: () => 'yes',
    setBadge: (count) => setNativeBadge(env.badge, count),
  };
}

/**
 * The iPhone app: no alerts until the paid Apple Developer Program (research R6), so it points
 * readers to the Home Screen web app; the badge still works while the app is open.
 */
export function iosDevice(env: Pick<NativeEnv, 'badge'>): DeviceAdapter {
  return {
    support: async () => ({ kind: 'unavailable', reason: 'native-ios' }),
    enable: async () => 'denied',
    disable: async () => undefined,
    refresh: async () => undefined,
    registered: () => false,
    badgeSupport: () => 'while-open',
    setBadge: (count) => setNativeBadge(env.badge, count),
  };
}
