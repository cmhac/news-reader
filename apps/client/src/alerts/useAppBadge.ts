import { useEffect, useRef } from 'react';
import type { Alerts } from './useAlerts';

/**
 * Keeps the app icon's number equal to the feed's unread newsletter count while the badge is on;
 * clears it when the count is 0 or the badge is turned off (spec 102 US4).
 */
export function useAppBadge(alerts: Alerts | null, unread: number | null): void {
  const last = useRef<number | null>(null);
  const on = Boolean(alerts?.loaded && alerts.state.badgeOn);
  const setBadge = alerts?.setBadge;
  useEffect(() => {
    if (!setBadge) return;
    const next = on && unread !== null ? Math.max(0, unread) : on ? null : 0;
    if (next === null || next === last.current) return;
    if (next === 0 && last.current === null && !on) return;
    last.current = next;
    void setBadge(next);
  }, [on, unread, setBadge]);
}
