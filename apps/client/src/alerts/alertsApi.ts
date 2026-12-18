import type { AlertFrequency, AlertPlatform } from '@news-reader/contracts';
import type { SupabaseClient } from '@supabase/supabase-js';

export type { AlertFrequency, AlertPlatform };

/** What the reader chose (spec 102). */
export interface AlertChoices {
  alertsOn: boolean;
  frequency: AlertFrequency;
  /** Local time for daily alerts, HH:MM. */
  dailyTime: string;
  badgeOn: boolean;
}

export interface AlertsState extends AlertChoices {
  /** The first-time ask was answered (including Not now). */
  answered: boolean;
  lastAlertAt: string | null;
  lastAlertCount: number | null;
}

/** One device's address for alerts. Web devices carry their push keys. */
export interface DeviceRegistration {
  deviceKey: string;
  platform: AlertPlatform;
  endpoint: string | null;
  p256dh?: string | null;
  auth?: string | null;
}

export interface AlertsApi {
  /** No row: the defaults, not answered. */
  state(): Promise<AlertsState>;
  save(choices: AlertChoices): Promise<void>;
  /** Records the first-time answer with the choices made there. */
  answer(choices: AlertChoices): Promise<void>;
  registerDevice(device: DeviceRegistration): Promise<void>;
  removeDevice(deviceKey: string): Promise<void>;
}

export const DEFAULT_CHOICES: AlertChoices = {
  alertsOn: false,
  frequency: 'arrival',
  dailyTime: '08:00',
  badgeOn: false,
};

export const DEFAULT_STATE: AlertsState = {
  ...DEFAULT_CHOICES,
  answered: false,
  lastAlertAt: null,
  lastAlertCount: null,
};

const FREQUENCIES: readonly AlertFrequency[] = ['arrival', 'few', 'daily'];

/** The device's own time zone, so daily and fixed-time alerts follow the reader's clock. */
export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

/** A `reader_alerts` row as the app reads it; anything missing or unknown falls back. */
export function readAlerts(row: Record<string, unknown> | undefined): AlertsState {
  if (!row) return { ...DEFAULT_STATE };
  const time = typeof row.daily_time === 'string' ? row.daily_time.slice(0, 5) : '';
  return {
    alertsOn: row.alerts_on === true,
    frequency: (FREQUENCIES as readonly unknown[]).includes(row.frequency)
      ? (row.frequency as AlertFrequency)
      : DEFAULT_CHOICES.frequency,
    dailyTime: /^\d\d:\d\d$/.test(time) ? time : DEFAULT_CHOICES.dailyTime,
    badgeOn: row.badge_on === true,
    answered: typeof row.answered_at === 'string',
    lastAlertAt: typeof row.last_alert_at === 'string' ? row.last_alert_at : null,
    lastAlertCount: typeof row.last_alert_count === 'number' ? row.last_alert_count : null,
  };
}

const params = (c: AlertChoices, timeZone: string) => ({
  p_alerts_on: c.alertsOn,
  p_frequency: c.frequency,
  p_daily_time: c.dailyTime,
  p_badge_on: c.badgeOn,
  p_time_zone: timeZone,
});

export function supabaseAlertsApi(
  client: SupabaseClient,
  timeZone: () => string = deviceTimeZone,
): AlertsApi {
  const call = async (name: string, args: Record<string, unknown>) => {
    const { error } = await client.rpc(name, args);
    if (error) throw new Error(error.message);
  };
  return {
    async state() {
      const { data, error } = await client
        .from('reader_alerts')
        .select(
          'alerts_on,frequency,daily_time,badge_on,answered_at,last_alert_at,last_alert_count',
        );
      if (error) throw new Error(error.message);
      return readAlerts((data as Record<string, unknown>[] | null)?.[0]);
    },
    save: (choices) => call('set_alerts', params(choices, timeZone())),
    answer: (choices) => call('answer_alerts', params(choices, timeZone())),
    registerDevice: (d) =>
      call('register_alert_device', {
        p_device_key: d.deviceKey,
        p_platform: d.platform,
        p_endpoint: d.endpoint,
        p_p256dh: d.p256dh ?? null,
        p_auth: d.auth ?? null,
      }),
    removeDevice: (deviceKey) => call('remove_alert_device', { p_device_key: deviceKey }),
  };
}

/**
 * The sample app's alerts (spec 102). `answered` starts as given; the sample never sends
 * anything. `devices` lets tests see what was registered.
 */
export function demoAlertsApi(start: Partial<AlertsState> = {}): AlertsApi & {
  devices: Map<string, DeviceRegistration>;
} {
  let state: AlertsState = { ...DEFAULT_STATE, ...start };
  const devices = new Map<string, DeviceRegistration>();
  return {
    devices,
    state: async () => ({ ...state }),
    async save(choices) {
      state = { ...state, ...choices };
    },
    async answer(choices) {
      state = { ...state, ...choices, answered: true };
    },
    async registerDevice(device) {
      devices.set(device.deviceKey, { ...device });
    },
    async removeDevice(deviceKey) {
      devices.delete(deviceKey);
    },
  };
}
