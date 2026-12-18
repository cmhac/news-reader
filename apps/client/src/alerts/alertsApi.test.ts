import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_STATE,
  demoAlertsApi,
  deviceTimeZone,
  readAlerts,
  supabaseAlertsApi,
} from './alertsApi';

const CHOICES = { alertsOn: true, frequency: 'daily' as const, dailyTime: '07:30', badgeOn: true };

function client(rows: unknown, error: { message: string } | null = null) {
  const rpc = vi.fn(async () => ({ error: null as { message: string } | null }));
  const select = vi.fn(async () => ({ data: rows, error }));
  const from = vi.fn(() => ({ select }));
  return { c: { rpc, from } as unknown as SupabaseClient, rpc, from, select };
}

describe('readAlerts', () => {
  it('gives the defaults without a row (contracts/client.md)', () => {
    expect(readAlerts(undefined)).toEqual(DEFAULT_STATE);
    expect(DEFAULT_STATE).toMatchObject({
      alertsOn: false,
      frequency: 'arrival',
      dailyTime: '08:00',
    });
  });

  it('reads a saved row, trimming seconds from the time', () => {
    expect(
      readAlerts({
        alerts_on: true,
        frequency: 'few',
        daily_time: '07:30:00',
        badge_on: true,
        answered_at: '2026-12-18T12:00:00Z',
        last_alert_at: '2026-12-18T13:00:00Z',
        last_alert_count: 4,
      }),
    ).toEqual({
      alertsOn: true,
      frequency: 'few',
      dailyTime: '07:30',
      badgeOn: true,
      answered: true,
      lastAlertAt: '2026-12-18T13:00:00Z',
      lastAlertCount: 4,
    });
  });

  it('falls back for anything it cannot read', () => {
    expect(readAlerts({ frequency: 'hourly', daily_time: 9 })).toEqual(DEFAULT_STATE);
    expect(readAlerts({ daily_time: 'soon' }).dailyTime).toBe('08:00');
  });
});

describe('supabaseAlertsApi', () => {
  it('reads the row and calls each function with the device time zone', async () => {
    const { c, rpc, from } = client([
      { alerts_on: true, frequency: 'arrival', daily_time: '08:00:00' },
    ]);
    const api = supabaseAlertsApi(c, () => 'America/New_York');
    expect((await api.state()).alertsOn).toBe(true);
    expect(from).toHaveBeenCalledWith('reader_alerts');
    await api.save(CHOICES);
    expect(rpc).toHaveBeenLastCalledWith('set_alerts', {
      p_alerts_on: true,
      p_frequency: 'daily',
      p_daily_time: '07:30',
      p_badge_on: true,
      p_time_zone: 'America/New_York',
    });
    await api.answer(CHOICES);
    expect(rpc).toHaveBeenLastCalledWith(
      'answer_alerts',
      expect.objectContaining({ p_frequency: 'daily' }),
    );
    await api.registerDevice({
      deviceKey: 'k'.repeat(32),
      platform: 'web',
      endpoint: 'https://p',
      p256dh: 'a',
      auth: 'b',
    });
    expect(rpc).toHaveBeenLastCalledWith('register_alert_device', {
      p_device_key: 'k'.repeat(32),
      p_platform: 'web',
      p_endpoint: 'https://p',
      p_p256dh: 'a',
      p_auth: 'b',
    });
    await api.registerDevice({ deviceKey: 'd'.repeat(32), platform: 'desktop', endpoint: null });
    expect(rpc).toHaveBeenLastCalledWith(
      'register_alert_device',
      expect.objectContaining({ p_p256dh: null, p_auth: null }),
    );
    await api.removeDevice('k'.repeat(32));
    expect(rpc).toHaveBeenLastCalledWith('remove_alert_device', { p_device_key: 'k'.repeat(32) });
  });

  it('gives the defaults with no row, and throws database errors', async () => {
    expect(await supabaseAlertsApi(client(null).c).state()).toEqual(DEFAULT_STATE);
    await expect(supabaseAlertsApi(client(null, { message: 'down' }).c).state()).rejects.toThrow(
      'down',
    );
    const { c, rpc } = client([]);
    rpc.mockResolvedValueOnce({ error: { message: 'refused' } });
    await expect(supabaseAlertsApi(c).save(CHOICES)).rejects.toThrow('refused');
  });

  it('uses the device time zone by default', () => {
    expect(deviceTimeZone()).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
    const spy = vi.spyOn(Intl, 'DateTimeFormat').mockReturnValue({
      resolvedOptions: () => ({ timeZone: '' }),
    } as unknown as Intl.DateTimeFormat);
    expect(deviceTimeZone()).toBe('UTC');
    spy.mockRestore();
  });
});

describe('demoAlertsApi', () => {
  it('keeps choices, the answer and devices in memory', async () => {
    const api = demoAlertsApi();
    expect((await api.state()).answered).toBe(false);
    await api.save(CHOICES);
    expect(await api.state()).toMatchObject({ ...CHOICES, answered: false });
    await api.answer({ ...CHOICES, alertsOn: false });
    expect(await api.state()).toMatchObject({ alertsOn: false, answered: true });
    await api.registerDevice({ deviceKey: 'x', platform: 'web', endpoint: null });
    expect(api.devices.has('x')).toBe(true);
    await api.removeDevice('x');
    expect(api.devices.size).toBe(0);
  });
});
