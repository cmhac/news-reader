import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { vi } from 'vitest';
import type { ConnectionState } from '../src/auth/useConnection';
import type { Directory } from '../src/data/bluesky';
import type { CatalogueApi } from '../src/data/catalogueApi';
import { demoFeedApi, demoNewsletterApi } from '../src/data/demoApi';
import { demoCatalogueApi, demoDirectory, demoSettingsApi } from '../src/data/demoCatalogue';
import type { FeedApi } from '../src/data/feedApi';
import type { NewsletterApi } from '../src/data/sendersApi';
import { demoShareApi, type ShareApi } from '../src/data/shareApi';
import type { SettingsApi } from '../src/data/settingsApi';
import type { DisplayState } from '../src/settings/useDisplayMode';
import { AppStateProvider } from '../src/shell/AppContext';

export const NOW = new Date('2026-12-10T19:00:00Z');

export function reader(over: Partial<ConnectionState> = {}): ConnectionState {
  return {
    loading: false,
    signedInAs: 'reader@example.com',
    connection: null,
    message: null,
    linkSent: false,
    signInWithGoogle: vi.fn(),
    connect: vi.fn(),
    disconnect: vi.fn(),
    sendLink: vi.fn(),
    verifyCode: vi.fn(),
    signOut: vi.fn(),
    ...over,
  };
}

/** Shows the current address so tests can check navigation. */
export function Where() {
  const location = useLocation();
  return <output data-testid="where">{`${location.pathname}${location.search}`}</output>;
}

export interface Setup {
  path: string;
  routes: ReactNode;
  feed?: FeedApi;
  senders?: NewsletterApi;
  reader?: ConnectionState;
  demo?: boolean;
  catalogue?: CatalogueApi;
  settings?: SettingsApi;
  directory?: Directory;
  admin?: boolean;
  display?: DisplayState;
  shares?: ShareApi;
}

export function display(over: Partial<DisplayState> = {}): DisplayState {
  return { theme: 'system', choose: vi.fn(), saveFailed: false, ...over };
}

export function renderAt({
  path,
  routes,
  feed = demoFeedApi(NOW),
  senders = demoNewsletterApi(NOW),
  reader: r = reader(),
  demo = false,
  catalogue = demoCatalogueApi(NOW, new Set()),
  settings = demoSettingsApi(),
  directory = demoDirectory(),
  admin = false,
  display: d = display(),
  shares = demoShareApi(feed),
}: Setup) {
  const value = {
    kind: 'ready' as const,
    feed,
    senders,
    catalogue,
    settings,
    directory,
    shares,
    reader: r,
    demo,
    admin,
    display: d,
  };
  const utils = render(
    <AppStateProvider value={value}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>{routes}</Routes>
        <Where />
      </MemoryRouter>
    </AppStateProvider>,
  );
  return { ...utils, feed, senders, catalogue, settings, reader: r, display: d, shares };
}

export const where = () => document.querySelector('[data-testid="where"]')?.textContent;

export const routeAll = (element: ReactNode) => <Route path="*" element={element} />;
