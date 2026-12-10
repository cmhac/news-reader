import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { vi } from 'vitest';
import type { ConnectionState } from '../src/auth/useConnection';
import { demoFeedApi, demoNewsletterApi } from '../src/data/demoApi';
import type { FeedApi } from '../src/data/feedApi';
import type { NewsletterApi } from '../src/data/sendersApi';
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
}

export function renderAt({
  path,
  routes,
  feed = demoFeedApi(NOW),
  senders = demoNewsletterApi(NOW),
  reader: r = reader(),
  demo = false,
}: Setup) {
  const utils = render(
    <AppStateProvider value={{ kind: 'ready', feed, senders, reader: r, demo }}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>{routes}</Routes>
        <Where />
      </MemoryRouter>
    </AppStateProvider>,
  );
  return { ...utils, feed, senders, reader: r };
}

export const where = () => document.querySelector('[data-testid="where"]')?.textContent;

export const routeAll = (element: ReactNode) => <Route path="*" element={element} />;
