import { vi } from 'vitest';
import { DEFAULT_STATE, type AlertsState } from '../src/alerts/alertsApi';
import type { Alerts } from '../src/alerts/useAlerts';

/** An alerts hook value for screen tests (spec 102). */
export function fakeAlerts(over: Partial<Alerts> = {}, state: Partial<AlertsState> = {}): Alerts {
  return {
    loaded: true,
    state: { ...DEFAULT_STATE, ...state },
    support: { kind: 'ok' },
    registered: false,
    badgeSupport: 'yes',
    failed: false,
    save: vi.fn(async () => undefined),
    answer: vi.fn(async () => undefined),
    enableDevice: vi.fn(async () => 'granted' as const),
    disableDevice: vi.fn(async () => undefined),
    setBadge: vi.fn(async () => undefined),
    ...over,
  };
}
