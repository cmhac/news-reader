import { describe, expect, it, vi } from 'vitest';
import { demoAlertsApi } from '../alertsApi';
import { desktopDevice, desktopEnv, type DesktopEnv } from './desktop';
import { REGISTERED_KEY } from './types';

const memory = () => {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
};

function env(over: Partial<DesktopEnv> = {}) {
  const notification = {
    permission: 'default' as NotificationPermission,
    requestPermission: vi.fn(async () => 'granted' as NotificationPermission),
  };
  const bridge = { setBadge: vi.fn(async () => true), badgeSupported: true };
  return {
    e: { notification, bridge, store: memory(), ...over } as DesktopEnv,
    notification,
    bridge,
  };
}

describe('desktop device (research R8)', () => {
  it('reports support from the Notification API', async () => {
    expect(
      await desktopDevice(demoAlertsApi(), env({ notification: undefined }).e).support(),
    ).toEqual({
      kind: 'unavailable',
      reason: 'no-push',
    });
    const t = env();
    expect(await desktopDevice(demoAlertsApi(), t.e).support()).toEqual({ kind: 'ok' });
    t.notification.permission = 'denied';
    expect(await desktopDevice(demoAlertsApi(), t.e).support()).toEqual({ kind: 'blocked' });
  });

  it('registers a row with no address, and removes it', async () => {
    const api = demoAlertsApi();
    const t = env();
    const device = desktopDevice(api, t.e);
    expect(await device.enable()).toBe('granted');
    expect([...api.devices.values()][0]).toMatchObject({ platform: 'desktop', endpoint: null });
    expect(device.registered()).toBe(true);
    await device.disable();
    expect(api.devices.size).toBe(0);
    t.notification.requestPermission.mockResolvedValue('denied');
    expect(await device.enable()).toBe('denied');
  });

  it('refreshes by permission', async () => {
    const api = demoAlertsApi();
    const t = env();
    const device = desktopDevice(api, t.e);
    await device.refresh();
    t.e.store.setItem(REGISTERED_KEY, '1');
    t.notification.permission = 'granted';
    await device.refresh();
    expect(api.devices.size).toBe(1);
    t.notification.permission = 'default';
    await device.refresh();
    expect(api.devices.size).toBe(0);
  });

  it('sets the badge through the preload where it can', async () => {
    const t = env();
    const device = desktopDevice(demoAlertsApi(), t.e);
    expect(device.badgeSupport()).toBe('while-open');
    await device.setBadge(-2);
    expect(t.bridge.setBadge).toHaveBeenCalledWith(0);
    t.bridge.setBadge.mockRejectedValue(new Error('x'));
    await expect(device.setBadge(3)).resolves.toBeUndefined();
    const none = desktopDevice(demoAlertsApi(), env({ bridge: undefined }).e);
    expect(none.badgeSupport()).toBe('no');
    await none.setBadge(1);
  });

  it('reads the window', () => {
    const e = desktopEnv({
      localStorage: window.localStorage,
      newsReader: { setBadge: vi.fn(), badgeSupported: false },
    } as unknown as Window);
    expect(e.notification).toBeUndefined();
    expect(e.bridge?.badgeSupported).toBe(false);
    const withN = desktopEnv({ Notification: { permission: 'granted' } } as unknown as Window);
    expect(withN.notification).toEqual({ permission: 'granted' });
  });
});
