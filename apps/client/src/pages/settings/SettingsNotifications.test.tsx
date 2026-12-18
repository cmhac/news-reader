import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fakeAlerts } from '../../../tests/alerts';
import type { Alerts } from '../../alerts/useAlerts';
import { AlertsProvider } from '../../alerts/useAlerts';
import { SettingsNotifications } from './SettingsNotifications';

const show = (alerts: Alerts | null) =>
  render(
    <AlertsProvider value={alerts}>
      <SettingsNotifications />
    </AlertsProvider>,
  );

describe('Settings › Notifications (mockups 4 to 7)', () => {
  it('is hidden until alerts are loaded', () => {
    show(null);
    show(fakeAlerts({ loaded: false }));
    expect(screen.queryByText('Notifications')).toBeNull();
  });

  it('saves each change and asks this device when alerts go on', async () => {
    const alerts = fakeAlerts();
    show(alerts);
    fireEvent.click(screen.getByRole('switch', { name: 'Alerts' }));
    expect(alerts.enableDevice).toHaveBeenCalled();
    expect(alerts.save).toHaveBeenCalledWith(expect.objectContaining({ alertsOn: true }));
    fireEvent.click(screen.getByRole('switch', { name: 'Unread count on the app icon' }));
    expect(alerts.save).toHaveBeenLastCalledWith(expect.objectContaining({ badgeOn: true }));
  });

  it('says when this device refused, and when a save failed', async () => {
    const alerts = fakeAlerts({
      enableDevice: vi.fn(async () => 'denied' as const),
      save: vi.fn(() => Promise.reject(new Error('down'))),
      failed: true,
    });
    show(alerts);
    expect(screen.getByRole('alert')).toHaveTextContent('That change was not saved');
    fireEvent.click(screen.getByRole('switch', { name: 'Alerts' }));
    expect(await screen.findByText(/did not allow alerts/)).toBeInTheDocument();
  });

  it('does not ask again when turning off or for a device already on', () => {
    const alerts = fakeAlerts({ registered: true }, { alertsOn: true });
    show(alerts);
    expect(screen.getByText(/^On for this device/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('switch', { name: 'Alerts' }));
    expect(alerts.enableDevice).not.toHaveBeenCalled();
  });

  it('offers this device when alerts are on for the account only', async () => {
    const alerts = fakeAlerts({}, { alertsOn: true });
    const { unmount } = show(alerts);
    fireEvent.click(screen.getByRole('button', { name: 'Turn on for this device' }));
    expect(alerts.enableDevice).toHaveBeenCalled();
    unmount();
    const refusing = fakeAlerts(
      { enableDevice: vi.fn(async () => 'denied' as const) },
      { alertsOn: true },
    );
    show(refusing);
    fireEvent.click(screen.getByRole('button', { name: 'Turn on for this device' }));
    await waitFor(() => expect(screen.getByText(/did not allow alerts/)).toBeInTheDocument());
  });

  it('shows Off and the note on a device that cannot', () => {
    show(fakeAlerts({ support: { kind: 'home-screen-needed' } }));
    expect(screen.getAllByText('Off')).toHaveLength(2);
    expect(screen.getByText(/Add to Home Screen/)).toBeInTheDocument();
  });
});
