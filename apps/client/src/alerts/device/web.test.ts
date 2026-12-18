import { describe, expect, it, vi } from 'vitest';
import { demoAlertsApi } from '../alertsApi';
import { REGISTERED_KEY } from './types';
import { browserEnv, keyBytes, webDevice, type WebEnv } from './web';

const memory = () => {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
};

function env(over: Partial<WebEnv> = {}, sub: Partial<PushSubscription> | null = null) {
  const unsubscribe = vi.fn(async () => true);
  const made = {
    endpoint: 'https://push.example/abc',
    toJSON: () => ({ endpoint: 'https://push.example/abc', keys: { p256dh: 'P', auth: 'A' } }),
    unsubscribe,
  };
  const pushManager = {
    getSubscription: vi.fn(async () => (sub ? { ...made, ...sub } : null)),
    subscribe: vi.fn(async () => made),
  };
  const notification = {
    permission: 'default' as NotificationPermission,
    requestPermission: vi.fn(async () => 'granted' as NotificationPermission),
  };
  const nav = {
    serviceWorker: { ready: Promise.resolve({ pushManager }) },
    setAppBadge: vi.fn(async () => undefined),
    clearAppBadge: vi.fn(async () => undefined),
  } as unknown as Navigator;
  const store = memory();
  const e: WebEnv = {
    navigator: nav,
    notification,
    pushManager: true,
    standalone: true,
    ios: false,
    vapidKey: 'AQAB',
    store,
    ...over,
  };
  return { e, pushManager, notification, nav, store, unsubscribe };
}

describe('keyBytes', () => {
  it('decodes base64url', () => {
    expect(Array.from(keyBytes('AQAB'))).toEqual([1, 0, 1]);
    expect(Array.from(keyBytes('-_8'))).toEqual([251, 255]);
  });
});

describe('web device support (contracts/client.md)', () => {
  it('needs the Home Screen on an iPhone tab', async () => {
    const { e } = env({ ios: true, standalone: false });
    expect(await webDevice(demoAlertsApi(), e).support()).toEqual({ kind: 'home-screen-needed' });
  });

  it('is unavailable without push, or without a key', async () => {
    expect(await webDevice(demoAlertsApi(), env({ notification: undefined }).e).support()).toEqual({
      kind: 'unavailable',
      reason: 'no-push',
    });
    expect(await webDevice(demoAlertsApi(), env({ pushManager: false }).e).support()).toMatchObject(
      {
        reason: 'no-push',
      },
    );
    const noWorker = env();
    noWorker.e.navigator = {} as Navigator;
    expect(await webDevice(demoAlertsApi(), noWorker.e).support()).toMatchObject({
      reason: 'no-push',
    });
    expect(await webDevice(demoAlertsApi(), env({ vapidKey: undefined }).e).support()).toEqual({
      kind: 'unavailable',
      reason: 'not-configured',
    });
  });

  it('is blocked when the browser refused, otherwise ok', async () => {
    const blocked = env();
    blocked.notification.permission = 'denied';
    expect(await webDevice(demoAlertsApi(), blocked.e).support()).toEqual({ kind: 'blocked' });
    expect(await webDevice(demoAlertsApi(), env().e).support()).toEqual({ kind: 'ok' });
  });
});

describe('web device enable, disable, refresh', () => {
  it('subscribes and registers the push keys', async () => {
    const api = demoAlertsApi();
    const { e, pushManager } = env();
    const device = webDevice(api, e);
    expect(await device.enable()).toBe('granted');
    expect(pushManager.subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: expect.any(Uint8Array),
    });
    const [row] = [...api.devices.values()];
    expect(row).toMatchObject({
      platform: 'web',
      endpoint: 'https://push.example/abc',
      p256dh: 'P',
      auth: 'A',
    });
    expect(device.registered()).toBe(true);
  });

  it('reuses a subscription and copes with one that has no keys', async () => {
    const api = demoAlertsApi();
    const { e, pushManager } = env({}, { toJSON: () => ({}) } as Partial<PushSubscription>);
    await webDevice(api, e).enable();
    expect(pushManager.subscribe).not.toHaveBeenCalled();
    expect([...api.devices.values()][0]).toMatchObject({
      endpoint: 'https://push.example/abc',
      p256dh: null,
      auth: null,
    });
  });

  it('does nothing when permission is refused', async () => {
    const api = demoAlertsApi();
    const { e, notification } = env();
    notification.requestPermission.mockResolvedValue('denied');
    expect(await webDevice(api, e).enable()).toBe('denied');
    expect(api.devices.size).toBe(0);
    expect(await webDevice(api, env({ notification: undefined }).e).enable()).toBe('denied');
  });

  it('unsubscribes and removes the row', async () => {
    const api = demoAlertsApi();
    const { e, unsubscribe } = env({}, {});
    const device = webDevice(api, e);
    await device.enable();
    await device.disable();
    expect(unsubscribe).toHaveBeenCalled();
    expect(api.devices.size).toBe(0);
    expect(device.registered()).toBe(false);
  });

  it('turns off even when the subscription cannot be read', async () => {
    const api = demoAlertsApi();
    const { e, pushManager } = env();
    pushManager.getSubscription.mockRejectedValue(new Error('gone'));
    await expect(webDevice(api, e).disable()).resolves.toBeUndefined();
    const failing = env({}, { unsubscribe: vi.fn(() => Promise.reject(new Error('x'))) });
    await expect(webDevice(api, failing.e).disable()).resolves.toBeUndefined();
  });

  it('refresh registers again when allowed and removes the row when not', async () => {
    const api = demoAlertsApi();
    const { e, notification, store } = env();
    const device = webDevice(api, e);
    await device.refresh();
    expect(api.devices.size).toBe(0);
    store.setItem(REGISTERED_KEY, '1');
    notification.permission = 'granted';
    await device.refresh();
    expect(api.devices.size).toBe(1);
    notification.permission = 'denied';
    await device.refresh();
    expect(api.devices.size).toBe(0);
    expect(device.registered()).toBe(false);
    store.setItem(REGISTERED_KEY, '1');
    await webDevice(api, { ...e, notification: undefined }).refresh();
    expect(store.getItem(REGISTERED_KEY)).toBeNull();
  });
});

describe('web badge', () => {
  it('sets and clears in an installed app', async () => {
    const { e, nav } = env();
    const device = webDevice(demoAlertsApi(), e);
    expect(device.badgeSupport()).toBe('yes');
    await device.setBadge(4);
    await device.setBadge(0);
    expect(
      (nav as unknown as { setAppBadge: ReturnType<typeof vi.fn> }).setAppBadge,
    ).toHaveBeenCalledWith(4);
    expect(
      (nav as unknown as { clearAppBadge: ReturnType<typeof vi.fn> }).clearAppBadge,
    ).toHaveBeenCalled();
  });

  it('does nothing in a tab or without the API, and ignores refusals', async () => {
    const tab = webDevice(demoAlertsApi(), env({ standalone: false }).e);
    expect(tab.badgeSupport()).toBe('no');
    await tab.setBadge(3);
    const bare = env();
    bare.e.navigator = {} as Navigator;
    expect(webDevice(demoAlertsApi(), bare.e).badgeSupport()).toBe('no');
    await webDevice(demoAlertsApi(), bare.e).setBadge(1);
    const refusing = env();
    (
      refusing.nav as unknown as { setAppBadge: ReturnType<typeof vi.fn> }
    ).setAppBadge.mockRejectedValue(new Error('no'));
    await expect(webDevice(demoAlertsApi(), refusing.e).setBadge(2)).resolves.toBeUndefined();
    const noClear = env();
    (noClear.nav as unknown as { clearAppBadge?: unknown }).clearAppBadge = undefined;
    await expect(webDevice(demoAlertsApi(), noClear.e).setBadge(0)).resolves.toBeUndefined();
  });
});

describe('browserEnv', () => {
  const win = (ua: string, extra: object = {}) =>
    ({
      navigator: { userAgent: ua, maxTouchPoints: 0, ...extra },
      matchMedia: () => ({ matches: false }),
      localStorage: window.localStorage,
      ...('Notification' in extra ? {} : {}),
    }) as unknown as Window;

  it('reads the browser', () => {
    const e = browserEnv(window, 'KEY');
    expect(e.vapidKey).toBe('KEY');
    expect(e.store).toBe(window.localStorage);
    expect(browserEnv(window, '').vapidKey).toBeUndefined();
  });

  it('spots iPhones, iPads and installed apps', () => {
    expect(browserEnv(win('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)')).ios).toBe(true);
    expect(browserEnv(win('Mozilla/5.0 (Macintosh)', { maxTouchPoints: 5 })).ios).toBe(true);
    expect(browserEnv(win('Mozilla/5.0 (Macintosh)')).ios).toBe(false);
    expect(browserEnv(win('x', { standalone: true })).standalone).toBe(true);
    const installed = { ...win('x'), matchMedia: () => ({ matches: true }) } as unknown as Window;
    expect(browserEnv(installed).standalone).toBe(true);
    const old = { ...win('x'), matchMedia: undefined } as unknown as Window;
    expect(browserEnv(old).standalone).toBe(false);
    expect(browserEnv(win('x')).notification).toBeUndefined();
    const withN = { ...win('x'), Notification: { permission: 'default' } } as unknown as Window;
    expect(browserEnv(withN).notification).toEqual({ permission: 'default' });
  });
});
