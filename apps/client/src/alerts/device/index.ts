import { Capacitor } from '@capacitor/core';
import type { AlertsApi } from '../alertsApi';
import { openPath } from '../openPath';
import { shellKind, type ShellKind } from '../../native/appLink';
import { desktopDevice, desktopEnv } from './desktop';
import { fakeDevice, type FakeOptions } from './fake';
import { androidDevice, iosDevice, nativeEnv } from './native';
import type { DeviceAdapter } from './types';
import { browserEnv, webDevice } from './web';

export type { DeviceAdapter, BadgeSupport, DeviceSupport } from './types';

export interface ChooseOptions {
  kind?: ShellKind;
  platform?: string;
  /** The sample app uses a fake device so recordings need no push service. */
  demo?: FakeOptions | null;
  open?: (path: string) => void;
}

/** One adapter per shell (contracts/client.md). */
export function chooseDevice(api: AlertsApi, options: ChooseOptions = {}): DeviceAdapter {
  const store = window.localStorage;
  if (options.demo) return fakeDevice(api, store, options.demo);
  const kind = options.kind ?? shellKind();
  const open = options.open ?? openPath;
  if (kind === 'phone') {
    const platform = options.platform ?? Capacitor.getPlatform();
    return platform === 'ios'
      ? iosDevice(nativeEnv(store, open))
      : androidDevice(api, nativeEnv(store, open));
  }
  if (kind === 'desktop') return desktopDevice(api, desktopEnv());
  return webDevice(api, browserEnv());
}
