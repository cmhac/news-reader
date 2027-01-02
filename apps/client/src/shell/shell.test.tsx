import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { fakeClient } from '../../tests/fakes';
import { NOW, reader, renderAt, Where, where } from '../../tests/app';
import { demoServices } from '../data/backend';
import { demoNewsletterApi } from '../data/demoApi';
import { demoCatalogueApi } from '../data/demoCatalogue';
import { setScreen, setWide } from '../test-setup';
import { AFTER_SIGN_IN, AppProvider, AppStateProvider, useApp } from './AppContext';
import { Settings } from '../pages/Settings';
import { AppShell } from './AppShell';
import { RequireReader } from './RequireReader';

function Show() {
  const app = useApp();
  return (
    <p>
      {app.kind === 'ready'
        ? `${app.demo ? 'demo' : 'live'} ${app.reader.signedInAs ?? 'out'} ${app.admin ? 'admin ' : ''}${app.reader.message ?? ''}`
        : `error ${app.message}`}
    </p>
  );
}

describe('AppProvider', () => {
  it('gives the sample reader in demo mode, whose actions only leave a note', () => {
    render(
      <AppProvider backend={{ kind: 'demo', ...demoServices() }}>
        <Show />
        <Act />
      </AppProvider>,
    );
    expect(screen.getByText(/^demo reader@example.com/)).toBeInTheDocument();
    for (const name of ['google', 'connect', 'disconnect', 'link', 'code', 'out']) {
      fireEvent.click(screen.getByRole('button', { name }));
    }
    expect(screen.getByText(/nothing was sent/)).toBeInTheDocument();
  });

  it('follows the Supabase session', async () => {
    const fake = fakeClient();
    render(
      <AppProvider backend={{ kind: 'supabase', client: fake.client, ...demoServices() }}>
        <Show />
      </AppProvider>,
    );
    await act(async () => fake.emit('INITIAL_SESSION', null));
    await act(async () => void (await new Promise((r) => setTimeout(r, 5))));
    expect(screen.getByText(/^live out/)).toBeInTheDocument();
  });

  it('asks whether the signed-in sample reader is an administrator', async () => {
    render(
      <AppProvider backend={{ kind: 'demo', ...demoServices() }}>
        <Show />
      </AppProvider>,
    );
    expect(await screen.findByText(/^demo reader@example.com admin/)).toBeInTheDocument();
  });

  it('treats a failed administrator check as not an administrator', async () => {
    const services = demoServices();
    services.adminApi.me = () => Promise.reject(new Error('down'));
    render(
      <AppProvider backend={{ kind: 'demo', ...services }}>
        <Show />
      </AppProvider>,
    );
    await act(async () => void (await new Promise((r) => setTimeout(r, 5))));
    expect(screen.getByText(/^demo reader@example.com$/)).toBeInTheDocument();
  });

  it('passes on a configuration error', () => {
    render(
      <AppProvider backend={{ kind: 'error', message: 'Missing configuration: X' }}>
        <Show />
      </AppProvider>,
    );
    expect(screen.getByText('error Missing configuration: X')).toBeInTheDocument();
  });

  it('has a safe default outside any provider', () => {
    render(<Show />);
    expect(screen.getByText('error No backend')).toBeInTheDocument();
  });
});

function Act() {
  const app = useApp();
  if (app.kind !== 'ready') return null;
  const r = app.reader;
  return (
    <>
      <button onClick={r.signInWithGoogle}>google</button>
      <button onClick={r.connect}>connect</button>
      <button onClick={r.disconnect}>disconnect</button>
      <button onClick={() => r.sendLink('a@b.c')}>link</button>
      <button onClick={() => r.verifyCode('a@b.c', '123456')}>code</button>
      <button onClick={r.signOut}>out</button>
    </>
  );
}

describe('RequireReader', () => {
  beforeEach(() => sessionStorage.clear());
  const routes = (
    <>
      <Route
        path="/feed"
        element={
          <RequireReader>
            <p>inside</p>
          </RequireReader>
        }
      />
      <Route path="/sign-in" element={<p>sign in page</p>} />
    </>
  );

  it('shows the screen to a signed-in reader', () => {
    renderAt({ path: '/feed', routes });
    expect(screen.getByText('inside')).toBeInTheDocument();
  });

  it('sends a signed-out reader to sign in and remembers where they were going', () => {
    renderAt({ path: '/feed?source=s1', routes, reader: reader({ signedInAs: null }) });
    expect(where()).toBe('/sign-in');
    expect(sessionStorage.getItem(AFTER_SIGN_IN)).toBe('/feed?source=s1');
  });

  it('waits while the session loads', () => {
    renderAt({ path: '/feed', routes, reader: reader({ loading: true }) });
    expect(screen.queryByText('inside')).toBeNull();
    expect(where()).toBe('/feed');
  });

  it('shows the configuration error', () => {
    render(
      <AppStateProvider value={{ kind: 'error', message: 'Missing configuration: Y' }}>
        <MemoryRouter initialEntries={['/feed']}>
          <Routes>{routes}</Routes>
        </MemoryRouter>
      </AppStateProvider>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Missing configuration: Y');
  });
});

describe('AppShell', () => {
  const shell = (path: string, r = reader()) =>
    renderAt({
      path,
      reader: r,
      routes: (
        <Route
          path="*"
          element={
            <AppShell>
              <p>screen</p>
            </AppShell>
          }
        />
      ),
    });

  it('uses bottom tabs on a phone and moves between places', () => {
    shell('/feed');
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(nav).toHaveClass('nr-tabs');
    fireEvent.click(screen.getByRole('button', { name: 'Sources' }));
    expect(where()).toBe('/sources');
    expect(screen.getByRole('button', { name: 'Sources' })).toHaveAttribute('aria-current', 'page');
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('button', { name: 'Settings' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('hides the tabs while a newsletter is open on a phone', () => {
    shell('/feed/letter/x');
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('has Saved between Sources and Settings, and hides the tabs over a saved letter (spec 100)', () => {
    const { unmount } = shell('/feed');
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Feed',
      'Sources',
      'Collections',
      'Settings',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Collections' }));
    expect(where()).toBe('/saved');
    expect(screen.getByRole('button', { name: 'Collections' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    unmount();
    shell('/saved/letter/x');
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('keeps the tabs for an old article address, which opens outside the app (spec 033)', () => {
    shell('/feed/article/x');
    expect(screen.getByRole('navigation')).toBeInTheDocument();
  });

  it('uses the sidebar with sign-out at desktop width, and follows width changes', () => {
    const r = reader();
    shell('/feed', r);
    setWide(true);
    expect(screen.getByRole('navigation', { name: 'Main' })).toHaveClass('nr-sidebar');
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(r.signOut).toHaveBeenCalled();
    setWide(false);
    expect(screen.getByRole('navigation', { name: 'Main' })).toHaveClass('nr-tabs');
  });

  it('keeps the four places, not the sidebar, on a phone held sideways (spec 148)', () => {
    setWide(true);
    setScreen([832, 384], [832, 384]);
    shell('/feed');
    const places = screen.getByRole('navigation', { name: 'Main' });
    expect(places).toHaveClass('nr-tabs');
    expect(places.closest('.nr-app')).toHaveClass('nr-app--side');
    expect(places.closest('.nr-app')).not.toHaveClass('nr-app--wide');
  });

  it('draws no sign-out without a reader', () => {
    setWide(true);
    render(
      <MemoryRouter>
        <AppShell>
          <p>screen</p>
        </AppShell>
        <Where />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
  });
});

describe('AppShell waiting badge', () => {
  it('shows the waiting count on Sources, in the sidebar too, and names one sender', async () => {
    const senders = demoNewsletterApi();
    const one = { ...senders, waitingCount: async () => 1 };
    renderAt({
      path: '/feed',
      senders: one,
      routes: (
        <Route
          path="*"
          element={
            <AppShell>
              <p>screen</p>
            </AppShell>
          }
        />
      ),
    });
    expect(
      await screen.findByRole('button', { name: 'Sources 1 newsletter to review' }),
    ).toBeVisible();
    setWide(true);
    expect(screen.getByRole('button', { name: 'Sources 1 newsletter to review' })).toBeVisible();
  });
});

describe('AppShell and Admin (spec 133)', () => {
  const shell = (admin: boolean, catalogue = demoCatalogueApi(NOW, new Set())) =>
    renderAt({
      path: '/feed',
      admin,
      catalogue,
      routes: (
        <Route
          path="*"
          element={
            <AppShell>
              <p>screen</p>
            </AppShell>
          }
        />
      ),
    });

  it('has no Admin place, and keeps Settings chosen on Admin addresses', async () => {
    shell(true);
    fireEvent.click(await screen.findByRole('button', { name: 'Settings' }));
    expect(screen.queryByRole('button', { name: /^Admin/ })).toBeNull();
    cleanup();
    renderAt({
      path: '/admin/users',
      admin: true,
      routes: (
        <Route
          path="*"
          element={
            <AppShell>
              <p>screen</p>
            </AppShell>
          }
        />
      ),
    });
    expect(screen.getByRole('button', { name: 'Settings' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    setWide(true);
    expect(screen.getByRole('button', { name: 'Settings' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.queryByRole('button', { name: /^Admin/ })).toBeNull();
  });

  it('counts waiting requests for the Settings button, and none when the check fails', async () => {
    const one = demoCatalogueApi(NOW, new Set());
    const rows = await one.adminRequests();
    const settings = (adminRequests: typeof one.adminRequests) =>
      renderAt({
        path: '/settings',
        admin: true,
        catalogue: { ...one, adminRequests },
        routes: (
          <Route
            path="*"
            element={
              <AppShell>
                <Settings />
              </AppShell>
            }
          />
        ),
      });
    settings(async () => rows.slice(0, 1));
    expect(
      await screen.findByRole('button', { name: 'Admin 1 outlet request waiting' }),
    ).toBeVisible();
    cleanup();
    settings(() => Promise.reject(new Error('down')));
    await act(async () => void (await new Promise((r) => setTimeout(r, 5))));
    expect(screen.getByRole('button', { name: 'Admin' })).toBeVisible();
  });
});
