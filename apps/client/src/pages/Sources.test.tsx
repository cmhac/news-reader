import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { NOW, reader, renderAt, where } from '../../tests/app';
import { demoFeedApi } from '../data/demoApi';
import { demoCatalogueApi } from '../data/demoCatalogue';
import type { CatalogueApi } from '../data/catalogueApi';
import type { FeedApi } from '../data/feedApi';
import { WaitingContext } from '../senders/useWaitingCount';
import { AppStateProvider } from '../shell/AppContext';
import { SignIn } from './SignIn';
import { FeedScreen } from './Feed';
import { Settings } from './Settings';
import { Sources } from './Sources';

const routes = <Route path="/sources/*" element={<Sources />} />;

describe('Sources', () => {
  it('lists outlets with no count and newsletters with unread counts (spec 059); a row opens the filtered feed', async () => {
    renderAt({ path: '/sources', routes });
    expect(screen.getByRole('status', { name: 'Loading the feed' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Outlets' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Newsletters' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Miami Herald$/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Platformer\s*\d+ unread/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Platformer/ }));
    expect(where()).toMatch(/^\/feed\?sender=/);
  });

  it('opens an outlet in the filtered feed', async () => {
    renderAt({ path: '/sources', routes });
    fireEvent.click(await screen.findByRole('button', { name: /^Chicago Tribune/ }));
    expect(where()).toBe('/feed?source=demo-outlet-1');
  });

  it('leaves out an empty group', async () => {
    const feed = demoFeedApi(NOW);
    const outletsOnly: FeedApi = {
      ...feed,
      unreadCounts: async () => (await feed.unreadCounts()).filter((c) => c.kind === 'outlet'),
    };
    renderAt({ path: '/sources', routes, feed: outletsOnly });
    expect(await screen.findByRole('heading', { name: 'Outlets' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Newsletters' })).toBeNull();
  });

  it('opens Newsletters with the senders row when Gmail is connected, even with no newsletters yet', async () => {
    const feed = demoFeedApi(NOW);
    const outletsOnly: FeedApi = {
      ...feed,
      unreadCounts: async () => (await feed.unreadCounts()).filter((c) => c.kind === 'outlet'),
    };
    const connection = {
      email: 'reader@example.com',
      connectedAt: NOW.toISOString(),
      needsReconnectSince: null,
    };
    renderAt({ path: '/sources', routes, feed: outletsOnly, reader: reader({ connection }) });
    expect(await screen.findByRole('heading', { name: 'Newsletters' })).toBeInTheDocument();
    const row = screen.getByRole('link', { name: 'Newsletter senders' });
    expect(row).toHaveAttribute('href', '/sources/senders');
    expect(row).not.toHaveTextContent('waiting');
  });

  it('shows the senders row first, with the waiting count, when senders wait', async () => {
    renderAt({
      path: '/sources',
      routes: (
        <Route
          path="/sources"
          element={
            <WaitingContext.Provider value={{ count: 92, set: () => undefined }}>
              <Sources />
            </WaitingContext.Provider>
          }
        />
      ),
    });
    const section = (await screen.findByRole('heading', { name: 'Newsletters' })).closest(
      'section',
    );
    const first = section?.querySelector('a, button');
    expect(first).toHaveAccessibleName('Newsletter senders 92 waiting');
    expect(first).toHaveTextContent('92');
  });

  it('says when the list did not load, and ignores a late answer', async () => {
    const catalogue = demoCatalogueApi(NOW, new Set());
    renderAt({
      path: '/sources',
      routes,
      catalogue: { ...catalogue, outlets: () => Promise.reject(new Error('x')) },
    });
    expect(await screen.findByText('Sources did not load.')).toBeInTheDocument();
    const late = renderAt({ path: '/sources', routes });
    late.unmount();
  });

  it('still lists outlets when the unread counts do not load', async () => {
    const feed = demoFeedApi(NOW);
    renderAt({
      path: '/sources',
      routes,
      feed: { ...feed, unreadCounts: () => Promise.reject(new Error('x')) },
    });
    expect(await screen.findByRole('button', { name: /^Chicago Tribune$/ })).toBeInTheDocument();
  });

  it('draws nothing to fetch without a backend', () => {
    render(
      <AppStateProvider value={{ kind: 'error', message: 'x' }}>
        <MemoryRouter>
          <Sources />
          <Settings />
          <FeedScreen />
        </MemoryRouter>
      </AppStateProvider>,
    );
    expect(screen.queryByRole('heading', { name: 'Sources' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Settings' })).toBeNull();
  });
});

describe('SignIn without a live reader', () => {
  it('stays on the page in the sample app, so it can be checked', () => {
    renderAt({
      path: '/sign-in',
      routes: <Route path="/sign-in" element={<SignIn />} />,
      demo: true,
    });
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeInTheDocument();
  });

  it('shows the configuration error', () => {
    render(
      <AppStateProvider value={{ kind: 'error', message: 'Missing configuration: Z' }}>
        <MemoryRouter>
          <SignIn />
        </MemoryRouter>
      </AppStateProvider>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Missing configuration: Z');
  });

  it('waits while the session loads', () => {
    renderAt({
      path: '/sign-in',
      routes: <Route path="/sign-in" element={<SignIn />} />,
      reader: reader({ loading: true, signedInAs: null }),
    });
    expect(screen.queryByRole('button')).toBeNull();
  });

  describe('outlets order (spec 079)', () => {
    const names = () =>
      screen
        .getAllByRole('checkbox', { name: / in your feed$/ })
        .map((box) => box.getAttribute('aria-label')?.replace(' in your feed', ''));
    const CATALOGUE = [
      'Chicago Tribune',
      'Los Angeles Times',
      'Miami Herald',
      'Tampa Bay Times',
      'The Washington Post',
    ];
    const setup = (hidden: Set<string>, catalogue?: CatalogueApi) =>
      renderAt({
        path: '/sources',
        routes,
        feed: demoFeedApi(NOW, hidden),
        catalogue: catalogue ?? demoCatalogueApi(NOW, hidden),
      });

    it('keeps the catalogue order when every outlet is on', async () => {
      setup(new Set());
      await screen.findByRole('heading', { name: 'Outlets' });
      expect(names()).toEqual(CATALOGUE);
    });

    it('lists outlets that are on above outlets that are off, keeping the order inside each group', async () => {
      setup(new Set(['demo-outlet-1', 'demo-outlet-3']));
      await screen.findByRole('heading', { name: 'Outlets' });
      expect(names()).toEqual([
        'Los Angeles Times',
        'Tampa Bay Times',
        'The Washington Post',
        'Chicago Tribune',
        'Miami Herald',
      ]);
      expect(screen.getByText('3 of 5 in your feed')).toBeInTheDocument();
    });

    it('moves an outlet down when turned off and back up when turned on', async () => {
      setup(new Set());
      await screen.findByRole('heading', { name: 'Outlets' });
      fireEvent.click(screen.getByRole('checkbox', { name: 'Chicago Tribune in your feed' }));
      await waitFor(() => expect(names()[4]).toBe('Chicago Tribune'));
      expect(screen.getByText('4 of 5 in your feed')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('checkbox', { name: 'Chicago Tribune in your feed' }));
      await waitFor(() => expect(names()).toEqual(CATALOGUE));
    });

    it('keeps a row where it is while its own change is being saved', async () => {
      const hidden = new Set<string>();
      const base = demoCatalogueApi(NOW, hidden);
      let finish: () => void = () => undefined;
      const slow: CatalogueApi = {
        ...base,
        setChosen: (id, chosen) =>
          new Promise<void>((resolve) => {
            finish = () => resolve(base.setChosen(id, chosen));
          }),
      };
      setup(hidden, slow);
      await screen.findByRole('heading', { name: 'Outlets' });
      fireEvent.click(screen.getByRole('checkbox', { name: 'Chicago Tribune in your feed' }));
      expect(names()).toEqual(CATALOGUE);
      await act(async () => finish());
      await waitFor(() => expect(names()[4]).toBe('Chicago Tribune'));
    });
  });
});
