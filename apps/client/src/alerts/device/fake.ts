import type { AlertsApi } from '../alertsApi';
import {
  deviceKey,
  registration,
  type DeviceAdapter,
  type BadgeSupport,
  type DeviceSupport,
  type KeyStore,
} from './types';

export interface FakeOptions {
  support?: DeviceSupport;
  /** What the permission prompt answers. */
  answer?: 'granted' | 'denied';
  badge?: BadgeSupport;
}

/** The sample app's and tests' device: no push service, everything else as on a real device. */
export function fakeDevice(
  api: AlertsApi,
  store: KeyStore,
  options: FakeOptions = {},
): DeviceAdapter & { badges: number[] } {
  const marked = registration(store);
  let support: DeviceSupport = options.support ?? { kind: 'ok' };
  const badges: number[] = [];
  return {
    badges,
    support: async () => support,
    async enable() {
      if ((options.answer ?? 'granted') === 'denied') {
        support = { kind: 'blocked' };
        return 'denied';
      }
      await api.registerDevice({ deviceKey: deviceKey(store), platform: 'web', endpoint: null });
      marked.set(true);
      return 'granted';
    },
    async disable() {
      marked.set(false);
      await api.removeDevice(deviceKey(store));
    },
    async refresh() {},
    registered: () => marked.get(),
    badgeSupport: () => options.badge ?? 'yes',
    async setBadge(count) {
      badges.push(count);
    },
  };
}
