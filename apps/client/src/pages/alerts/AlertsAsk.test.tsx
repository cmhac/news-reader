import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeAlerts } from '../../../tests/alerts';
import { demoSettingsApi } from '../../data/demoCatalogue';
import type { Onboarding } from '../../data/settingsApi';
import { AlertsAsk, resetAlertsAsk } from './AlertsAsk';

afterEach(resetAlertsAsk);

const settings = (onboarding: Onboarding) => demoSettingsApi(false, onboarding);
const FINISHED: Onboarding = { state: 'finished', step: null };

describe('AlertsAsk (spec 102 Q2)', () => {
  it('shows once per app start to a set-up reader who never answered', async () => {
    const onNote = vi.fn();
    const alerts = fakeAlerts({ enableDevice: vi.fn(async () => 'denied' as const) });
    const { unmount } = render(
      <AlertsAsk alerts={alerts} settings={settings(FINISHED)} who="a@x" onNote={onNote} />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Turn on' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(onNote).toHaveBeenCalledWith(expect.stringMatching(/blocked alerts/));
    unmount();
    render(<AlertsAsk alerts={alerts} settings={settings(FINISHED)} who="a@x" onNote={onNote} />);
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes quietly when nothing needs saying', async () => {
    const onNote = vi.fn();
    render(
      <AlertsAsk
        alerts={fakeAlerts()}
        settings={settings({ state: 'skipped', step: null })}
        who="b@x"
        onNote={onNote}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Turn on' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(onNote).not.toHaveBeenCalled();
  });

  it('waits for readers still in setup, answered readers and unknown state', async () => {
    const cases = [
      { alerts: fakeAlerts(), s: settings({ state: 'in_progress', step: 4 }) },
      { alerts: fakeAlerts({}, { answered: true }), s: settings(FINISHED) },
      { alerts: fakeAlerts({ loaded: false }), s: settings(FINISHED) },
      { alerts: null, s: settings(FINISHED) },
    ];
    for (const [i, c] of cases.entries()) {
      const { unmount } = render(
        <AlertsAsk alerts={c.alerts} settings={c.s} who={`c${i}@x`} onNote={vi.fn()} />,
      );
      await new Promise((r) => setTimeout(r, 0));
      expect(screen.queryByRole('dialog')).toBeNull();
      unmount();
    }
    const broken = settings(FINISHED);
    broken.onboarding = () => Promise.reject(new Error('down'));
    render(<AlertsAsk alerts={fakeAlerts()} settings={broken} who="d@x" onNote={vi.fn()} />);
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('drops a late answer after leaving the feed', async () => {
    let finish: (v: Onboarding) => void = () => undefined;
    const slow = settings(FINISHED);
    slow.onboarding = () => new Promise((r) => (finish = r));
    const { unmount } = render(
      <AlertsAsk alerts={fakeAlerts()} settings={slow} who="e@x" onNote={vi.fn()} />,
    );
    unmount();
    finish(FINISHED);
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
