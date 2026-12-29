import { describe, expect, it, vi } from 'vitest';
import { demoAlertsApi } from '../alertsApi';
import { androidDevice, hasFirebase, iosDevice, nativeEnv, type NativeEnv } from './native';
import { REGISTERED_KEY } from './types';

const memory = () => {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
};

type Listener = (value: unknown) => void;

function plugins(answer: 'token' | 'error' | 'silent' | 'throw' = 'token') {
  const listeners = new Map<string, Listener[]>();
  const removed: string[] = [];
  const push = {
    checkPermissions: vi.fn(async () => ({ receive: 'prompt' })),
    requestPermissions: vi.fn(async () => ({ receive: 'granted' })),
    register: vi.fn(async () => {
      if (answer === 'throw') throw new Error('no firebase');
      const fire = (name: string, value: unknown) =>
        (listeners.get(name) ?? []).forEach((fn) => fn(value));
      queueMicrotask(() => {
        if (answer === 'token') fire('registration', { value: 'fcm-token' });
        if (answer === 'error') fire('registrationError', { error: 'bad' });
      });
    }),
    unregister: vi.fn(async () => undefined),
    addListener: vi.fn(async (name: string, fn: Listener) => {
      listeners.set(name, [...(listeners.get(name) ?? []), fn]);
      return { remove: async () => void removed.push(name) };
    }),
  };
  const badge = {
    set: vi.fn(async () => undefined),
    clear: vi.fn(async () => undefined),
    isSupported: vi.fn(async () => ({ isSupported: true })),
    checkPermissions: vi.fn(async () => ({ display: 'granted' })),
    requestPermissions: vi.fn(async () => ({ display: 'granted' })),
  };
  return { push, badge, listeners, removed };
}

function env(p = plugins(), firebase = true) {
  const open = vi.fn();
  const store = memory();
  const e = {
    push: p.push,
    badge: p.badge,
    store,
    firebase: async () => firebase,
    open,
    timeoutMs: 20,
  } as unknown as NativeEnv;
  return { e, open, store, ...p };
}

describe('hasFirebase', () => {
  it('reads push-config.json', async () => {
    const ok = vi.fn(async () => new Response('{"fcm":true}'));
    expect(await hasFirebase(ok as unknown as typeof fetch)).toBe(true);
    const no = async () => new Response('{"fcm":false}');
    expect(await hasFirebase(no as unknown as typeof fetch)).toBe(false);
    const missing = async () => new Response('', { status: 404 });
    expect(await hasFirebase(missing as unknown as typeof fetch)).toBe(false);
    const broken = async () => {
      throw new Error('offline');
    };
    expect(await hasFirebase(broken as unknown as typeof fetch)).toBe(false);
  });

  it('builds the real plugins', async () => {
    const e = nativeEnv(memory(), vi.fn());
    expect(typeof e.push.register).toBe('function');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 404 })),
    );
    await expect(e.firebase()).resolves.toBe(false);
    vi.unstubAllGlobals();
  });
});

describe('android device (research R5)', () => {
  it('says not configured without Firebase settings', async () => {
    const { e } = env(plugins(), false);
    expect(await androidDevice(demoAlertsApi(), e).support()).toEqual({
      kind: 'unavailable',
      reason: 'not-configured',
    });
  });

  it('is blocked when refused, ok otherwise, and opens the feed from an alert', async () => {
    const t = env();
    const device = androidDevice(demoAlertsApi(), t.e);
    expect(await device.support()).toEqual({ kind: 'ok' });
    await device.support();
    expect(
      t.push.addListener.mock.calls.filter((c) => c[0] === 'pushNotificationActionPerformed'),
    ).toHaveLength(1);
    const tap = (data?: unknown) =>
      t.listeners.get('pushNotificationActionPerformed')?.[0]?.({ notification: { data } });
    tap();
    tap({ count: 2 });
    tap({ kind: 'trends_failing', url: '/admin/outlets' });
    expect(t.open.mock.calls).toEqual([['/feed'], ['/feed'], ['/admin/outlets']]);
    t.push.checkPermissions.mockResolvedValue({ receive: 'denied' });
    expect(await device.support()).toEqual({ kind: 'blocked' });
  });

  it('registers the Firebase token', async () => {
    const api = demoAlertsApi();
    const t = env();
    const device = androidDevice(api, t.e);
    expect(await device.enable()).toBe('granted');
    expect([...api.devices.values()][0]).toMatchObject({
      platform: 'android',
      endpoint: 'fcm-token',
    });
    expect(device.registered()).toBe(true);
    await new Promise((r) => setTimeout(r, 0));
    expect(t.removed.sort()).toEqual(['registration', 'registrationError']);
  });

  it('waits for Firebase with the standard timeout', async () => {
    const t = env();
    delete (t.e as { timeoutMs?: number }).timeoutMs;
    expect(await androidDevice(demoAlertsApi(), t.e).enable()).toBe('granted');
  });

  it('refuses when permission is not given', async () => {
    const t = env();
    t.push.requestPermissions.mockResolvedValue({ receive: 'denied' });
    expect(await androidDevice(demoAlertsApi(), t.e).enable()).toBe('denied');
  });

  it('fails on a registration error, a thrown register or no answer', async () => {
    await expect(androidDevice(demoAlertsApi(), env(plugins('error')).e).enable()).rejects.toThrow(
      'bad',
    );
    await expect(androidDevice(demoAlertsApi(), env(plugins('throw')).e).enable()).rejects.toThrow(
      'no firebase',
    );
    await expect(androidDevice(demoAlertsApi(), env(plugins('silent')).e).enable()).rejects.toThrow(
      'No answer from Firebase',
    );
  });

  it('fails when the row cannot be saved', async () => {
    const api = demoAlertsApi();
    api.registerDevice = () => Promise.reject(new Error('down'));
    await expect(androidDevice(api, env().e).enable()).rejects.toThrow('down');
  });

  it('turns off and refreshes', async () => {
    const api = demoAlertsApi();
    const t = env();
    const device = androidDevice(api, t.e);
    await device.enable();
    t.push.unregister.mockRejectedValue(new Error('x'));
    await device.disable();
    expect(api.devices.size).toBe(0);
    await device.refresh();
    expect(api.devices.size).toBe(0);
    t.store.setItem(REGISTERED_KEY, '1');
    t.push.checkPermissions.mockResolvedValue({ receive: 'granted' });
    await device.refresh();
    expect(api.devices.size).toBe(1);
    t.push.checkPermissions.mockResolvedValue({ receive: 'denied' });
    await device.refresh();
    expect(api.devices.size).toBe(0);
    t.store.setItem(REGISTERED_KEY, '1');
    await androidDevice(api, env(plugins(), false).e).refresh();
  });

  it('sets and clears the launcher badge', async () => {
    const t = env();
    const device = androidDevice(demoAlertsApi(), t.e);
    expect(device.badgeSupport()).toBe('yes');
    await device.setBadge(5);
    expect(t.badge.set).toHaveBeenCalledWith({ count: 5 });
    await device.setBadge(0);
    expect(t.badge.clear).toHaveBeenCalled();
  });
});

describe('the badge plugin', () => {
  it('asks permission when needed and respects a refusal', async () => {
    const t = env();
    t.badge.checkPermissions.mockResolvedValue({ display: 'prompt' });
    t.badge.requestPermissions.mockResolvedValue({ display: 'denied' });
    await iosDevice(t.e).setBadge(2);
    expect(t.badge.set).not.toHaveBeenCalled();
    t.badge.checkPermissions.mockResolvedValue({ display: 'prompt-with-rationale' });
    t.badge.requestPermissions.mockResolvedValue({ display: 'granted' });
    await iosDevice(t.e).setBadge(2);
    expect(t.badge.set).toHaveBeenCalledWith({ count: 2 });
  });

  it('skips unsupported launchers and swallows errors', async () => {
    const t = env();
    t.badge.isSupported.mockResolvedValue({ isSupported: false });
    await iosDevice(t.e).setBadge(2);
    expect(t.badge.set).not.toHaveBeenCalled();
    t.badge.clear.mockRejectedValue(new Error('x'));
    await expect(iosDevice(t.e).setBadge(0)).resolves.toBeUndefined();
  });
});

describe('iPhone app (research R6)', () => {
  it('has no alerts yet but keeps the badge while open', async () => {
    const device = iosDevice(env().e);
    expect(await device.support()).toEqual({ kind: 'unavailable', reason: 'native-ios' });
    expect(await device.enable()).toBe('denied');
    await device.disable();
    await device.refresh();
    expect(device.registered()).toBe(false);
    expect(device.badgeSupport()).toBe('while-open');
  });
});
