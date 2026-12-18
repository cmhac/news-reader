import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeAlerts } from '../../../tests/alerts';
import { DeviceOffer, OFFER_KEY, showOffer } from './DeviceOffer';

afterEach(() => window.localStorage.clear());

const READY = fakeAlerts({}, { answered: true, alertsOn: true });

describe('DeviceOffer (mockup 8)', () => {
  it('shows only for a new device with alerts on', () => {
    const store = { getItem: () => null };
    expect(showOffer(READY, store)).toBe(true);
    expect(showOffer(null, store)).toBe(false);
    expect(
      showOffer(fakeAlerts({ registered: true }, { answered: true, alertsOn: true }), store),
    ).toBe(false);
    expect(showOffer(fakeAlerts({}, { answered: true }), store)).toBe(false);
    expect(showOffer(fakeAlerts({}, { alertsOn: true }), store)).toBe(false);
    expect(
      showOffer(
        fakeAlerts({ support: { kind: 'blocked' } }, { answered: true, alertsOn: true }),
        store,
      ),
    ).toBe(false);
    expect(
      showOffer(fakeAlerts({ loaded: false }, { answered: true, alertsOn: true }), store),
    ).toBe(false);
    expect(showOffer(READY, { getItem: () => 'dismissed' })).toBe(false);
  });

  it('Turn on asks this device', async () => {
    const alerts = fakeAlerts({}, { answered: true, alertsOn: true });
    const onNote = vi.fn();
    render(<DeviceOffer alerts={alerts} onNote={onNote} />);
    expect(
      screen.getByText('Your alerts are on. Get them on this device too?'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Turn on' }));
    await waitFor(() => expect(alerts.enableDevice).toHaveBeenCalled());
    expect(onNote).not.toHaveBeenCalled();
  });

  it('a refusal closes it and says so', async () => {
    const alerts = fakeAlerts(
      { enableDevice: vi.fn(async () => 'denied' as const) },
      { answered: true, alertsOn: true },
    );
    const onNote = vi.fn();
    render(<DeviceOffer alerts={alerts} onNote={onNote} />);
    fireEvent.click(screen.getByRole('button', { name: 'Turn on' }));
    await waitFor(() => expect(onNote).toHaveBeenCalled());
    expect(screen.queryByRole('complementary')).toBeNull();
  });

  it('Close remembers on this device', () => {
    render(<DeviceOffer alerts={READY} onNote={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(window.localStorage.getItem(OFFER_KEY)).toBe('dismissed');
    expect(screen.queryByRole('complementary')).toBeNull();
  });
});
