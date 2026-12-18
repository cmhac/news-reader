/** What this device can do with alerts (contracts/client.md). */
export type DeviceSupport =
  | { kind: 'ok' }
  | { kind: 'blocked' }
  | { kind: 'home-screen-needed' }
  | { kind: 'unavailable'; reason: 'no-push' | 'not-configured' | 'native-ios' };

/** `yes`: the number stays on the icon; `while-open`: it changes only while the app is open. */
export type BadgeSupport = 'yes' | 'while-open' | 'no';

export interface DeviceAdapter {
  support(): Promise<DeviceSupport>;
  /** Asks permission (call only from a tap), subscribes and registers this device. */
  enable(): Promise<'granted' | 'denied'>;
  /** Unsubscribes and removes this device's row. */
  disable(): Promise<void>;
  /** On app start: registers again when allowed, removes the row when permission was taken back. */
  refresh(): Promise<void>;
  /** This device was turned on for alerts (and not turned off since). */
  registered(): boolean;
  badgeSupport(): BadgeSupport;
  /** 0 clears the badge. Never throws. */
  setBadge(count: number): Promise<void>;
}

export type KeyStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const DEVICE_KEY = 'nr.alerts.device';
export const REGISTERED_KEY = 'nr.alerts.registered';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** This device's own id for its alerts row, made once and kept (32 URL-safe characters). */
export function deviceKey(
  store: KeyStore,
  random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n)),
): string {
  const kept = store.getItem(DEVICE_KEY);
  if (kept && /^[A-Za-z0-9_-]{16,64}$/.test(kept)) return kept;
  const made = Array.from(random(32), (b) => ALPHABET[b % 64]).join('');
  store.setItem(DEVICE_KEY, made);
  return made;
}

/** Whether this device was turned on for alerts, remembered on the device. */
export const registration = (store: KeyStore) => ({
  get: () => store.getItem(REGISTERED_KEY) === '1',
  set: (on: boolean) =>
    on ? store.setItem(REGISTERED_KEY, '1') : store.removeItem(REGISTERED_KEY),
});
