import type { AlertChoices } from '../../alerts/alertsApi';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fakeAlerts } from '../../../tests/alerts';
import { AlertsSheet, answerAsk } from './AlertsSheet';
import { BLOCKED_TEXT } from './notes';

const START: AlertChoices = {
  alertsOn: true,
  frequency: 'arrival',
  dailyTime: '08:00',
  badgeOn: true,
};

describe('AlertsSheet (mockups 1, 2)', () => {
  it('Turn on asks this device and saves the answer', async () => {
    const alerts = fakeAlerts();
    const onClose = vi.fn();
    render(<AlertsSheet alerts={alerts} onClose={onClose} />);
    expect(screen.getByRole('dialog', { name: 'Get newsletter alerts' })).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Alerts' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Turn on' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledWith(null));
    expect(alerts.enableDevice).toHaveBeenCalled();
    expect(alerts.answer).toHaveBeenCalledWith(START);
  });

  it('Not now, the backdrop and Escape decline', async () => {
    for (const act of [
      () => fireEvent.click(screen.getAllByRole('button', { name: 'Not now' })[0] as HTMLElement),
      () => fireEvent.click(screen.getAllByRole('button', { name: 'Not now' })[1] as HTMLElement),
      () => fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' }),
    ]) {
      const alerts = fakeAlerts();
      const onClose = vi.fn();
      const { unmount } = render(<AlertsSheet alerts={alerts} onClose={onClose} />);
      act();
      await waitFor(() => expect(onClose).toHaveBeenCalled());
      expect(alerts.answer).toHaveBeenCalledWith({ ...START, alertsOn: false, badgeOn: false });
      expect(alerts.enableDevice).not.toHaveBeenCalled();
      unmount();
    }
  });

  it('says Done with everything off', () => {
    render(<AlertsSheet alerts={fakeAlerts()} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('switch', { name: 'Alerts' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Unread count on the app icon' }));
    expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument();
  });

  it('keeps the sheet open and says so when the answer is not saved', async () => {
    const alerts = fakeAlerts({ answer: vi.fn(() => Promise.reject(new Error('down'))) });
    const onClose = vi.fn();
    render(<AlertsSheet alerts={alerts} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Turn on' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t save. Try again.');
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Turn on' })).toBeEnabled();
  });

  it('keeps focus inside', () => {
    render(<AlertsSheet alerts={fakeAlerts()} onClose={vi.fn()} />);
    const dialog = screen.getByRole('dialog');
    const turnOn = screen.getByRole('button', { name: 'Turn on' });
    const first = screen.getByRole('switch', { name: 'Alerts' });
    turnOn.focus();
    fireEvent.keyDown(dialog, { key: 'Tab' });
    expect(first).toHaveFocus();
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true });
    expect(turnOn).toHaveFocus();
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true });
    fireEvent.keyDown(dialog, { key: 'Tab' });
    fireEvent.keyDown(dialog, { key: 'a' });
  });
});

describe('answerAsk', () => {
  it('records a refusal with the note (US2 scenario 4)', async () => {
    const alerts = fakeAlerts({ enableDevice: vi.fn(async () => 'denied' as const) });
    expect(await answerAsk(alerts, { ...START })).toBe(BLOCKED_TEXT);
    expect(alerts.answer).toHaveBeenCalled();
  });

  it('does not ask a device already on, or one that cannot', async () => {
    const on = fakeAlerts({ registered: true });
    await answerAsk(on, { ...START });
    expect(on.enableDevice).not.toHaveBeenCalled();
    const blocked = fakeAlerts({ support: { kind: 'blocked' } });
    await answerAsk(blocked, { ...START });
    expect(blocked.enableDevice).not.toHaveBeenCalled();
  });
});
