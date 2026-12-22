import { describe, expect, it } from 'vitest';
import { fakeAlerts } from '../../../tests/alerts';
import { alertsOffNote, ASK_START, badgeOffNote, DECLINED, statusNote } from './notes';

describe('ask choices', () => {
  it('start on where the device can, and Not now turns both off', () => {
    expect(ASK_START(fakeAlerts())).toMatchObject({
      alertsOn: true,
      badgeOn: true,
      frequency: 'arrival',
    });
    const tab = fakeAlerts({ support: { kind: 'home-screen-needed' }, badgeSupport: 'no' });
    expect(ASK_START(tab)).toMatchObject({ alertsOn: false, badgeOn: false });
    expect(DECLINED(ASK_START(fakeAlerts()))).toMatchObject({ alertsOn: false, badgeOn: false });
  });
});

describe('notes by device (mockups 4, 6, 7)', () => {
  it('explains why alerts are off', () => {
    expect(alertsOffNote(fakeAlerts())).toBeNull();
    expect(alertsOffNote(fakeAlerts({ support: null }))).toBeNull();
    expect(alertsOffNote(fakeAlerts({ support: { kind: 'blocked' } }))).toBe(
      'Blocked on this device',
    );
    expect(alertsOffNote(fakeAlerts({ support: { kind: 'home-screen-needed' } }))).toMatch(
      /iPhone/,
    );
    for (const [reason, text] of [
      ['native-ios', 'Not available in the iPhone app yet'],
      ['no-push', 'Not available in this browser'],
      ['not-configured', 'Not available on this device yet'],
    ] as const) {
      expect(alertsOffNote(fakeAlerts({ support: { kind: 'unavailable', reason } }))).toBe(text);
    }
  });

  it('explains why the badge is off', () => {
    expect(badgeOffNote(fakeAlerts())).toBeNull();
    expect(badgeOffNote(fakeAlerts({ support: { kind: 'home-screen-needed' } }))).toBe(
      'Not available in a browser tab',
    );
    expect(badgeOffNote(fakeAlerts({ badgeSupport: 'no' }))).toBe('Not available on this device');
  });

  it('gives the status note', () => {
    expect(statusNote(fakeAlerts())).toBeNull();
    expect(statusNote(fakeAlerts({ support: { kind: 'home-screen-needed' } }))).toMatch(
      /Add to Home Screen/,
    );
    expect(statusNote(fakeAlerts({ support: { kind: 'blocked' } }))).toMatch(/^Alerts are blocked/);
    expect(
      statusNote(fakeAlerts({ support: { kind: 'unavailable', reason: 'native-ios' } })),
    ).toMatch(/Home Screen/);
    expect(
      statusNote(fakeAlerts({ support: { kind: 'unavailable', reason: 'no-push' } })),
    ).toBeNull();
    expect(statusNote(fakeAlerts({ registered: true }, { alertsOn: true }))).toMatch(
      /^On for this device/,
    );
    expect(statusNote(fakeAlerts({}, { alertsOn: true }))).toBeNull();
    expect(statusNote(fakeAlerts({ badgeSupport: 'while-open' }, { badgeOn: true }))).toMatch(
      /only while News reader is open/,
    );
  });
});
