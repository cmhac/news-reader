import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { NOW, reader, renderAt, where } from '../../tests/app';
import { demoFeedApi } from '../data/demoApi';
import { demoCatalogueApi } from '../data/demoCatalogue';
import type { FeedApi } from '../data/feedApi';
import { WaitingContext } from '../senders/useWaitingCount';
import { AppStateProvider } from '../shell/AppContext';
import { SignIn } from './SignIn';
import { FeedScreen } from './Feed';
import { Settings } from './Settings';
import { Sources } from './Sources';

const routes = <Route path="/sources/*" element={<Sources />} />;

describe('Sources', () => {
  it('lists outlets with no count and newsletters with unread counts, under letters; a row opens its feed', async () => {
    renderAt({ path: '/sources', routes });
    expect(screen.getByRole('status', { name: 'Loading the feed' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /^Miami Herald$/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'M' })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: /^Platformer\s*\d+ unread/ }));
    expect(where()).toMatch(/^\/feed\?sender=/);
  });

  it('searches by name, grouped by kind, and clears', async () => {
    renderAt({ path: '/sources', routes });
    await screen.findByRole('button', { name: /^Miami Herald$/ });
    const box = screen.getByRole('searchbox', { name: 'Search sources' });
    fireEvent.change(box, { target: { value: 'mia' } });
    expect(screen.getByRole('heading', { name: 'News outlets' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Your newsletters' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Show' })).toBeNull();
    fireEvent.change(box, { target: { value: 'platformer' } });
    expect(screen.getByRole('heading', { name: 'Your newsletters' })).toBeInTheDocument();
    fireEvent.change(box, { target: { value: 'zzz' } });
    expect(screen.getByText('No sources match “zzz”')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Clear search' }).at(-1) as HTMLElement);
    expect(box).toHaveValue('');
    expect(box).toHaveFocus();
    expect(screen.getByRole('button', { name: /^Miami Herald$/ })).toBeInTheDocument();
  });

  it('narrows to newsletters, outlets or unread', async () => {
    renderAt({ path: '/sources', routes });
    await screen.findByRole('button', { name: /^Miami Herald$/ });
    fireEvent.click(screen.getByRole('button', { name: 'Newsletters' }));
    expect(screen.queryByRole('button', { name: /^Miami Herald$/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Platformer/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Outlets' }));
    expect(screen.queryByRole('button', { name: /^Platformer/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Unread' }));
    expect(screen.getByRole('button', { name: /^Platformer/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Miami Herald$/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^All · \d+$/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('says when no newsletter or unread newsletter is there', async () => {
    const feed = demoFeedApi(NOW);
    const outletsOnly: FeedApi = {
      ...feed,
      unreadCounts: async () => (await feed.unreadCounts()).filter((c) => c.kind === 'outlet'),
    };
    renderAt({ path: '/sources', routes, feed: outletsOnly });
    await screen.findByRole('button', { name: /^Miami Herald$/ });
    fireEvent.click(screen.getByRole('button', { name: 'Newsletters' }));
    expect(screen.getByText('No newsletters yet')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Unread' }));
    expect(screen.getByText('No unread newsletters')).toBeInTheDocument();
  });

  it('opens an outlet in the filtered feed', async () => {
    renderAt({ path: '/sources', routes });
    fireEvent.click(await screen.findByRole('button', { name: /^Chicago Tribune/ }));
    expect(where()).toBe('/feed?source=demo-outlet-1');
  });

  it('shows the review row above the search when senders wait, even without Gmail', async () => {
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
    const row = await screen.findByRole('link', { name: /newsletters? to review/ });
    expect(row).toHaveAttribute('href', '/sources/senders');
    const box = screen.getByRole('searchbox', { name: 'Search sources' });
    expect(row.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.change(box, { target: { value: 'a' } });
    expect(screen.queryByRole('link', { name: /to review/ })).toBeNull();
  });

  it('says when the list did not load, and ignores a late answer', async () => {
    const catalogue = demoCatalogueApi(NOW, new Set());
    renderAt({
      path: '/sources',
      routes,
      catalogue: { ...catalogue, outlets: () => Promise.reject(new Error('x')) },
    });
    expect(await screen.findByText('Couldn’t load your sources')).toBeInTheDocument();
    // What did load is still there.
    expect(await screen.findByRole('button', { name: /^Platformer/ })).toBeInTheDocument();
    const late = renderAt({ path: '/sources', routes });
    late.unmount();
  });

  it('loads the outlets again from Try again', async () => {
    const catalogue = demoCatalogueApi(NOW, new Set());
    let fail = true;
    renderAt({
      path: '/sources',
      routes,
      catalogue: {
        ...catalogue,
        outlets: () => (fail ? Promise.reject(new Error('x')) : catalogue.outlets()),
      },
    });
    await screen.findByText('Couldn’t load your sources');
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: /^Miami Herald$/ })).toBeInTheDocument();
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
});
