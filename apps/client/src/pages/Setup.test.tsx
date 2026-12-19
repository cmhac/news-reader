import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NOW, reader, renderAt, where } from '../../tests/app';
import { demoFeedApi, demoNewsletterApi } from '../data/demoApi';
import { demoCatalogueApi, demoSettingsApi } from '../data/demoCatalogue';
import { DEMO_OUTLETS } from '../data/demoData';
import type { Onboarding } from '../data/settingsApi';
import type { FirstPassProgress } from '../gmail/firstPass/runFirstPass';
import { fakeAlerts } from '../../tests/alerts';
import { AFTER_SIGN_IN, AppStateProvider } from '../shell/AppContext';
import { Setup } from './Setup';

const CONNECTED = {
  email: 'reader@example.com',
  connectedAt: '2026-12-08T15:00:00Z',
  needsReconnectSince: null,
  syncEnabled: false,
};

function at({
  chosen = [] as string[],
  onboarding = { state: 'not_started', step: null } as Onboarding,
  ...over
}: Partial<Parameters<typeof renderAt>[0]> & { chosen?: string[]; onboarding?: Onboarding } = {}) {
  const hidden = new Set<string>(
    DEMO_OUTLETS.map((o) => o.id).filter((id) => !chosen.includes(id)),
  );
  const settings = demoSettingsApi(false, onboarding);
  const save = vi.spyOn(settings, 'saveOnboarding');
  const r = renderAt({
    path: '/setup',
    routes: (
      <>
        <Route path="/setup" element={<Setup />} />
        <Route path="/feed" element={<p>Feed</p>} />
      </>
    ),
    feed: demoFeedApi(NOW, hidden),
    catalogue: demoCatalogueApi(NOW, hidden),
    senders: demoNewsletterApi(NOW),
    settings,
    ...over,
  });
  return { ...r, save, hidden };
}

const next = () => fireEvent.click(within(screen.getByRole('contentinfo')).getByRole('button'));

afterEach(() => {
  sessionStorage.clear();
  vi.useRealTimers();
});

describe('Setup (spec 062)', () => {
  it('walks the five steps with Back and saves each step', async () => {
    const { save } = at({ reader: reader({ connection: CONNECTED }), alerts: fakeAlerts() });
    expect(
      await screen.findByRole('heading', { name: 'Welcome to News reader' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 5')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    await waitFor(() => expect(save).toHaveBeenCalledWith('in_progress', 1));

    next();
    expect(await screen.findByRole('heading', { name: 'Choose your news' })).toBeInTheDocument();
    expect(screen.getByText('Step 2 of 5')).toBeInTheDocument();
    expect(save).toHaveBeenLastCalledWith('in_progress', 2);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('heading', { name: 'Welcome to News reader' })).toBeInTheDocument();
    next();
    next();
    expect(screen.getByRole('heading', { name: 'Add your newsletters' })).toBeInTheDocument();
    expect(screen.getByText(/Gmail is connected/)).toBeInTheDocument();
    next();
    expect(screen.getByRole('heading', { name: 'Review your newsletters' })).toBeInTheDocument();
    expect(screen.getByText('Step 4 of 5')).toBeInTheDocument();
    next();
    expect(screen.getByRole('heading', { name: 'Stay up to date' })).toBeInTheDocument();
    expect(screen.getByText('Step 5 of 5')).toBeInTheDocument();
    expect(save).toHaveBeenLastCalledWith('in_progress', 5);
  });

  it('starts a new reader with no outlets ticked and saves each choice', async () => {
    const { hidden } = at({ onboarding: { state: 'in_progress', step: 2 } });
    const la = await screen.findByLabelText('Los Angeles Times in your feed');
    expect(la).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Continue without outlets' })).toBeInTheDocument();
    fireEvent.click(la);
    await waitFor(() => expect(hidden.has('demo-outlet-2')).toBe(false));
    expect(la).toBeChecked();
    expect(screen.getByRole('button', { name: 'Continue with 1 outlet' })).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Miami Herald in your feed'));
    expect(
      await screen.findByRole('button', { name: 'Continue with 2 outlets' }),
    ).toBeInTheDocument();
    fireEvent.click(la);
    await waitFor(() => expect(hidden.has('demo-outlet-2')).toBe(true));
  });

  it('shows an existing reader their outlets ticked (FR-006)', async () => {
    at({
      chosen: ['demo-outlet-1', 'demo-outlet-4'],
      onboarding: { state: 'in_progress', step: 2 },
    });
    expect(await screen.findByRole('heading', { name: 'Your news' })).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByLabelText('Chicago Tribune in your feed')).toBeChecked(),
    );
    expect(screen.getByLabelText('Miami Herald in your feed')).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Continue with 2 outlets' })).toBeInTheDocument();
  });

  it('puts a choice back and says so when it is not saved', async () => {
    const hidden = new Set<string>(DEMO_OUTLETS.map((o) => o.id));
    const catalogue = demoCatalogueApi(NOW, hidden);
    catalogue.setChosen = vi.fn(() => Promise.reject(new Error('down')));
    at({ catalogue, onboarding: { state: 'in_progress', step: 2 } });
    const box = await screen.findByLabelText('Miami Herald in your feed');
    fireEvent.click(box);
    expect(
      await screen.findByText('Miami Herald could not be changed. Try again.'),
    ).toBeInTheDocument();
    expect(box).not.toBeChecked();
    next();
    expect(screen.queryByText(/could not be changed/)).toBeNull();
  });

  it('says when the outlets cannot be loaded', async () => {
    const catalogue = demoCatalogueApi(NOW, new Set());
    catalogue.outlets = () => Promise.reject(new Error('down'));
    at({ catalogue, onboarding: { state: 'in_progress', step: 2 } });
    expect(await screen.findByText(/outlets could not be loaded/)).toBeInTheDocument();
  });

  it('opens at step 1 when setup state cannot be read', async () => {
    const settings = demoSettingsApi();
    settings.onboarding = () => Promise.reject(new Error('down'));
    at({ settings });
    expect(await screen.findByText('Step 1 of 5')).toBeInTheDocument();
  });

  it('reruns from step 1 for a reader who finished, keeping choices', async () => {
    const { save } = at({
      chosen: ['demo-outlet-5'],
      onboarding: { state: 'finished', step: null },
    });
    expect(await screen.findByText('Step 1 of 5')).toBeInTheDocument();
    await waitFor(() => expect(save).toHaveBeenCalledWith('in_progress', 1));
  });

  it('connects Gmail and comes back to the review step', async () => {
    const r = reader();
    const { save } = at({ reader: r, onboarding: { state: 'in_progress', step: 3 } });
    expect(await screen.findByText('Find the newsletters you already get')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Connect Gmail' }));
    await waitFor(() => expect(r.connect).toHaveBeenCalled());
    expect(screen.getByText('Step 4 of 5')).toBeInTheDocument();
    expect(sessionStorage.getItem(AFTER_SIGN_IN)).toBe('/setup');
    expect(save).toHaveBeenCalledWith('in_progress', 4);
  });

  it('brings a reader back to the Gmail step when they picked another account (spec 096)', async () => {
    at({
      reader: reader({
        message: 'Gmail has to be maya@example.com. You picked other@gmail.com. …',
        gmailNotOwn: { expected: 'maya@example.com', picked: 'other@gmail.com' },
      }),
      onboarding: { state: 'in_progress', step: 4 },
    });
    expect(await screen.findByText('Step 3 of 5')).toBeInTheDocument();
    const notice = screen.getByRole('alert');
    expect(notice).toHaveTextContent(
      'Gmail has to be maya@example.com. You picked other@gmail.com. Connect the Gmail account for maya@example.com, or skip this step for now.',
    );
    expect(screen.queryByText(/You picked other@gmail.com\. …/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Not now' })).toBeInTheDocument();
  });

  it('lets a reader go on without Gmail and says there is nothing to review', async () => {
    at({
      reader: reader({ message: 'Gmail permission was declined.' }),
      onboarding: { state: 'in_progress', step: 3 },
    });
    expect(await screen.findByText('Gmail permission was declined.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(await screen.findByText(/Gmail isn’t connected/)).toBeInTheDocument();
  });

  it('skips from any step and finishes from the last, landing on the feed', async () => {
    const first = at({ onboarding: { state: 'in_progress', step: 2 } });
    fireEvent.click(await screen.findByRole('button', { name: 'Skip' }));
    await waitFor(() => expect(where()).toBe('/feed'));
    expect(first.save).toHaveBeenLastCalledWith('skipped', null);
    first.unmount();

    const second = at({
      reader: reader({ connection: CONNECTED }),
      onboarding: { state: 'in_progress', step: 5 },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Finish' }));
    await waitFor(() => expect(where()).toBe('/feed'));
    expect(second.save).toHaveBeenLastCalledWith('finished', null);
  });

  it('finishes even when the state cannot be saved', async () => {
    const settings = demoSettingsApi(false, { state: 'in_progress', step: 1 });
    settings.saveOnboarding = () => Promise.reject(new Error('down'));
    at({ settings });
    fireEvent.click(await screen.findByRole('button', { name: 'Skip' }));
    await waitFor(() => expect(where()).toBe('/feed'));
  });

  it('shows the pass running here, with waiting senders to decide', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const progress: FirstPassProgress = {
      status: 'running',
      checked: 120,
      senders: 5,
      backTo: '2026-12-03T12:00:00Z',
    };
    const senders = demoNewsletterApi(NOW);
    const list = vi.spyOn(senders, 'list');
    at({
      senders,
      reader: reader({ connection: CONNECTED, firstPass: progress }),
      onboarding: { state: 'in_progress', step: 4 },
    });
    expect(await screen.findByText('Checking your newest mail…')).toBeInTheDocument();
    expect(
      screen.getByText('Checked 120 emails, back to Dec 3 · 5 senders so far'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Continue, keep checking in the background' }),
    ).toBeInTheDocument();
    // Let the bar start its clock (a passive effect) before time moves on.
    await act(async () => {});
    await act(async () => vi.advanceTimersByTime(3_000));
    expect(screen.getByRole('progressbar', { name: 'Gmail check' })).toHaveAttribute('value', '3');
    const rows = await screen.findByRole('list', { name: 'Waiting senders' });
    expect(list.mock.calls.length).toBeGreaterThanOrEqual(1);
    const approve = within(rows).getAllByRole('button', { name: /^Approve / })[0] as HTMLElement;
    fireEvent.click(approve);
    expect(await screen.findByRole('button', { name: 'Undo' })).toBeInTheDocument();
  });

  it('shows outlets loading, and outlets with no feed count as not chosen', async () => {
    const catalogue = demoCatalogueApi(NOW, new Set());
    const outlets = catalogue.outlets.bind(catalogue);
    let release: () => void = () => undefined;
    catalogue.outlets = () =>
      new Promise((resolve) => {
        release = () => void outlets().then(resolve);
      });
    const feed = demoFeedApi(NOW, new Set());
    feed.unreadCounts = async () => [];
    at({ catalogue, feed, onboarding: { state: 'in_progress', step: 2 } });
    expect(await screen.findByLabelText('Loading outlets')).toBeInTheDocument();
    act(() => release());
    expect(await screen.findByLabelText('Chicago Tribune in your feed')).not.toBeChecked();
    expect(screen.getByRole('heading', { name: 'Choose your news' })).toBeInTheDocument();
  });

  it('draws nothing without a backend', () => {
    render(
      <AppStateProvider value={{ kind: 'error', message: 'x' }}>
        <MemoryRouter>
          <Setup />
        </MemoryRouter>
      </AppStateProvider>,
    );
    expect(screen.queryByRole('heading')).toBeNull();
  });

  describe('step 5, alerts (spec 102)', () => {
    it('starts with alerts and the badge on, and Finish answers and asks this device', async () => {
      const alerts = fakeAlerts();
      const { save } = at({ alerts, onboarding: { state: 'in_progress', step: 5 } });
      expect(await screen.findByRole('switch', { name: 'Alerts' })).toHaveAttribute(
        'aria-checked',
        'true',
      );
      expect(screen.getByRole('radio', { name: /As they arrive/ })).toBeChecked();
      fireEvent.click(screen.getByRole('radio', { name: /Once a day/ }));
      fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
      await waitFor(() => expect(where()).toBe('/feed'));
      expect(alerts.enableDevice).toHaveBeenCalled();
      expect(alerts.answer).toHaveBeenCalledWith({
        alertsOn: true,
        frequency: 'daily',
        dailyTime: '08:00',
        badgeOn: true,
      });
      expect(save).toHaveBeenLastCalledWith('finished', null);
    });

    it('skipping does not answer', async () => {
      const alerts = fakeAlerts();
      at({ alerts, onboarding: { state: 'in_progress', step: 5 } });
      fireEvent.click(await screen.findByRole('button', { name: 'Skip' }));
      await waitFor(() => expect(where()).toBe('/feed'));
      expect(alerts.answer).not.toHaveBeenCalled();
    });

    it('finishes even when the answer cannot be saved', async () => {
      const alerts = fakeAlerts({ answer: vi.fn(() => Promise.reject(new Error('down'))) });
      at({ alerts, onboarding: { state: 'in_progress', step: 5 } });
      fireEvent.click(await screen.findByRole('button', { name: 'Finish' }));
      await waitFor(() => expect(where()).toBe('/feed'));
    });

    it('waits for the device before showing the choices', async () => {
      at({ alerts: fakeAlerts({ support: null }), onboarding: { state: 'in_progress', step: 5 } });
      expect(await screen.findByRole('button', { name: 'Finish' })).toBeInTheDocument();
      expect(screen.queryByRole('switch', { name: 'Alerts' })).toBeNull();
    });
  });
});
