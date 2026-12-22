import type { AlertChoices } from '../../alerts/alertsApi';
import type { Alerts } from '../../alerts/useAlerts';

/** The choices the first-time ask starts with: on, as they arrive, with the badge (mockup 1). */
export const ASK_START = (alerts: Alerts): AlertChoices => {
  const usable = alerts.support?.kind === 'ok';
  return {
    alertsOn: usable,
    frequency: alerts.state.frequency,
    dailyTime: alerts.state.dailyTime,
    badgeOn: alerts.badgeSupport !== 'no',
  };
};

/** Not now: the reader declined both. */
export const DECLINED = (choices: AlertChoices): AlertChoices => ({
  ...choices,
  alertsOn: false,
  badgeOn: false,
});

/** Why the alerts switch cannot work here, as the Off row's note (mockups 6, 7). */
export function alertsOffNote(alerts: Alerts): string | null {
  const support = alerts.support;
  if (!support || support.kind === 'ok') return null;
  if (support.kind === 'blocked') return 'Blocked on this device';
  if (support.kind === 'home-screen-needed') return 'Not available in a browser tab on iPhone';
  if (support.reason === 'native-ios') return 'Not available in the iPhone app yet';
  if (support.reason === 'no-push') return 'Not available in this browser';
  return 'Not available on this device yet';
}

/** Why the badge switch cannot work here. */
export function badgeOffNote(alerts: Alerts): string | null {
  if (alerts.support?.kind === 'home-screen-needed') return 'Not available in a browser tab';
  return alerts.badgeSupport === 'no' ? 'Not available on this device' : null;
}

/** The note under the controls in Settings (mockups 4, 6, 7, FR-020). */
export function statusNote(alerts: Alerts): string | null {
  const support = alerts.support;
  if (support?.kind === 'home-screen-needed') {
    return 'Alerts on iPhone need the Home Screen app. In Safari, tap Share › Add to Home Screen, then open News reader from there.';
  }
  if (support?.kind === 'blocked') {
    return 'Alerts are blocked. Allow News reader in this device’s or browser’s notification settings.';
  }
  if (support?.kind === 'unavailable' && support.reason === 'native-ios') {
    return 'Alerts aren’t in the iPhone app yet. They work in the web app added to your Home Screen.';
  }
  if (alerts.state.alertsOn && support?.kind === 'ok' && alerts.registered) {
    return 'On for this device and others where you turned them on';
  }
  if (alerts.state.badgeOn && alerts.badgeSupport === 'while-open') {
    return 'The icon count updates only while News reader is open';
  }
  return null;
}

/** After a tap that asked this device: the words for a refusal (spec US2 scenario 4). */
export const BLOCKED_TEXT = 'This device blocked alerts. You can allow them later in Settings.';
