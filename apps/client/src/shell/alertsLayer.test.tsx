import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { demoAlertsApi } from '../alerts/alertsApi';
import { useAlertsContext } from '../alerts/useAlerts';
import { alertsDemo, demoServices } from '../data/backend';
import { AppProvider, demoDevice, useApp } from './AppContext';

afterEach(() => window.localStorage.clear());

function Probe() {
  const app = useApp();
  const alerts = useAlertsContext();
  if (app.kind !== 'ready' || !alerts) return null;
  return (
    <>
      <p>{`${alerts.support?.kind ?? 'unknown'} ${alerts.registered ? 'on' : 'off'} ${app.reader.message ?? ''}`}</p>
      <button type="button" onClick={() => void alerts.enableDevice()}>
        enable
      </button>
      <button type="button" onClick={app.reader.signOut}>
        out
      </button>
    </>
  );
}

describe('alerts in the app (spec 102)', () => {
  it('reads the sample alert state from the address', () => {
    expect(alertsDemo('?demo=reader&alerts=ask')).toBe('ask');
    expect(alertsDemo('?alerts=nonsense')).toBe('none');
    expect(demoDevice('blocked')).toEqual({ support: { kind: 'blocked' } });
    expect(demoDevice('home-screen')).toEqual({ support: { kind: 'home-screen-needed' } });
    expect(demoDevice()).toEqual({});
  });

  it('shows each sample device and signs out after turning this device off', async () => {
    const services = demoServices(new Date(), 'reader', 'offer');
    const alerts = services.alerts as ReturnType<typeof demoAlertsApi>;
    render(
      <AppProvider backend={{ kind: 'demo', alertsDemo: 'offer', ...services }}>
        <Probe />
      </AppProvider>,
    );
    expect(await screen.findByText(/^ok off/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'enable' }));
    expect(await screen.findByText(/^ok on/)).toBeInTheDocument();
    expect(alerts.devices.size).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: 'out' }));
    await waitFor(() => expect(screen.getByText(/nothing was sent/)).toBeInTheDocument());
    expect(alerts.devices.size).toBe(0);
  });

  it('still signs out when the device cannot be turned off', async () => {
    const services = demoServices(new Date(), 'reader', 'offer');
    services.alerts.removeDevice = () => Promise.reject(new Error('down'));
    render(
      <AppProvider backend={{ kind: 'demo', ...services }}>
        <Probe />
      </AppProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'enable' }));
    await screen.findByText(/^ok on/);
    fireEvent.click(screen.getByRole('button', { name: 'out' }));
    await waitFor(() => expect(screen.getByText(/nothing was sent/)).toBeInTheDocument());
  });

  it('gives a blocked sample device', async () => {
    const services = demoServices(new Date(), 'reader', 'blocked');
    render(
      <AppProvider backend={{ kind: 'demo', alertsDemo: 'blocked', ...services }}>
        <Probe />
      </AppProvider>,
    );
    expect(await screen.findByText(/^blocked/)).toBeInTheDocument();
  });

  it('sets up a new reader and the ask state', async () => {
    const fresh = demoServices(new Date(), 'onboarding');
    expect((await fresh.alerts.state()).answered).toBe(false);
    const ask = demoServices(new Date(), 'reader', 'ask');
    expect((await ask.alerts.state()).answered).toBe(false);
    const plain = demoServices();
    expect((await plain.alerts.state()).answered).toBe(true);
    await act(async () => undefined);
  });
});

describe('the desktop app', () => {
  it('watches its own alerts', async () => {
    vi.resetModules();
    vi.doMock('../native/appLink', async (load) => ({
      ...(await load<typeof import('../native/appLink')>()),
      shellKind: () => 'desktop',
    }));
    const { AppProvider: Provider } = await import('./AppContext');
    const { demoServices: services } = await import('../data/backend');
    const { fakeClient } = await import('../../tests/fakes');
    const fake = fakeClient();
    const s = services();
    const state = vi.spyOn(s.alerts, 'state');
    render(
      <Provider backend={{ kind: 'supabase', client: fake.client, ...s }}>
        <p>desktop</p>
      </Provider>,
    );
    expect(screen.getByText('desktop')).toBeInTheDocument();
    await act(async () => fake.emit('INITIAL_SESSION', null));
    expect(state).not.toHaveBeenCalled();
    vi.doUnmock('../native/appLink');
  });
});
