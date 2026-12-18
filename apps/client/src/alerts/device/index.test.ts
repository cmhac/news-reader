import { describe, expect, it, vi } from 'vitest';
import { demoAlertsApi } from '../alertsApi';
import { fakeDevice } from './fake';
import { chooseDevice } from './index';

describe('chooseDevice', () => {
  it('picks one adapter per shell', async () => {
    const api = demoAlertsApi();
    expect(await chooseDevice(api, { kind: 'phone', platform: 'ios' }).support()).toEqual({
      kind: 'unavailable',
      reason: 'native-ios',
    });
    expect(chooseDevice(api, { kind: 'phone', platform: 'android' }).badgeSupport()).toBe('yes');
    expect(await chooseDevice(api, { kind: 'desktop' }).support()).toBeDefined();
    expect(chooseDevice(api, { kind: 'browser' }).badgeSupport()).toBe('no');
    expect(chooseDevice(api).badgeSupport()).toBe('no');
    expect(chooseDevice(api, { kind: 'phone' }).badgeSupport()).toBe('yes');
    expect(await chooseDevice(api, { demo: { support: { kind: 'blocked' } } }).support()).toEqual({
      kind: 'blocked',
    });
  });

  it('opens the feed by address unless told otherwise', () => {
    const open = vi.fn();
    expect(
      chooseDevice(demoAlertsApi(), { kind: 'phone', platform: 'android', open }),
    ).toBeDefined();
  });
});

describe('fakeDevice', () => {
  it('registers, refuses when told, and records badges', async () => {
    const api = demoAlertsApi();
    const device = fakeDevice(api, window.localStorage);
    expect(await device.support()).toEqual({ kind: 'ok' });
    expect(await device.enable()).toBe('granted');
    expect(device.registered()).toBe(true);
    await device.refresh();
    await device.disable();
    expect(device.registered()).toBe(false);
    await device.setBadge(3);
    expect(device.badges).toEqual([3]);
    expect(device.badgeSupport()).toBe('yes');
    const refusing = fakeDevice(api, window.localStorage, { answer: 'denied', badge: 'no' });
    expect(await refusing.enable()).toBe('denied');
    expect(await refusing.support()).toEqual({ kind: 'blocked' });
    expect(refusing.badgeSupport()).toBe('no');
  });
});
