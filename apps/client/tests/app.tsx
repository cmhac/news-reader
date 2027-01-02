import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { vi } from 'vitest';
import { demoAlertsApi, type AlertsApi } from '../src/alerts/alertsApi';
import type { Alerts } from '../src/alerts/useAlerts';
import { AlertsProvider } from '../src/alerts/useAlerts';
import type { ConnectionState } from '../src/auth/useConnection';
import type { AdminApi } from '../src/data/adminApi';
import type { CatalogueApi } from '../src/data/catalogueApi';
import { demoCollectionsApi, type CollectionsApi } from '../src/data/collectionsApi';
import { demoQueueApi, type QueueApi } from '../src/data/queueApi';
import { demoAdminApi } from '../src/data/demoAdmin';
import {
  demoFeedApi,
  demoNewsletterApi,
  demoTopicsApi,
  type DemoFeedApi,
} from '../src/data/demoApi';
import { demoCatalogueApi, demoSettingsApi } from '../src/data/demoCatalogue';
import type { FeedApi } from '../src/data/feedApi';
import type { NewsletterApi } from '../src/data/sendersApi';
import { demoShareApi, type ShareApi } from '../src/data/shareApi';
import type { SettingsApi } from '../src/data/settingsApi';
import type { TopicsApi } from '../src/data/topicsApi';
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
    setMoveNewsletters: vi.fn(async () => true),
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
  admin?: boolean;
  owner?: boolean;
  adminApi?: AdminApi;
  display?: DisplayState;
  shares?: ShareApi;
  alertsApi?: AlertsApi;
  /** Named collections (spec 110); by default the sample ones over `feed`. */
  collections?: CollectionsApi;
  /** The reading queue (spec 149); by default an empty one over `feed`. */
  queue?: QueueApi;
  topics?: TopicsApi;
  /** The alerts hook's value, for screens that show alerts (spec 102). */
  alerts?: Alerts | null;
}

export function display(over: Partial<DisplayState> = {}): DisplayState {
  return {
    theme: 'system',
    choose: vi.fn(),
    saveFailed: false,
    settled: true,
    switchToEreader: vi.fn(() => false),
    undoEreader: vi.fn(),
    ...over,
  };
}

/** One queue for each feed, as in the app, so a screen drawn again finds it loaded. */
const queues = new WeakMap<FeedApi, QueueApi>();
const queueOf = (feed: FeedApi): QueueApi => {
  const queue = queues.get(feed) ?? demoQueueApi(feed, () => NOW);
  queues.set(feed, queue);
  return queue;
};

export function renderAt({
  path,
  routes,
  feed = demoFeedApi(NOW),
  senders = demoNewsletterApi(NOW),
  reader: r = reader(),
  demo = false,
  catalogue = demoCatalogueApi(NOW, new Set()),
  settings = demoSettingsApi(),
  admin = false,
  owner = false,
  adminApi = demoAdminApi(NOW, admin, owner),
  display: d = display(),
  shares = demoShareApi(feed),
  alertsApi = demoAlertsApi({ answered: true }),
  collections = demoCollectionsApi(feed, () => NOW),
  queue = queueOf(feed),
  topics = demoTopicsApi('shownRows' in feed ? (feed as DemoFeedApi) : demoFeedApi(NOW)),
  alerts = null,
}: Setup) {
  const value = {
    kind: 'ready' as const,
    feed,
    senders,
    catalogue,
    settings,
    shares,
    reader: r,
    demo,
    admin,
    owner,
    adminApi,
    display: d,
    alerts: alertsApi,
    collections,
    queue,
    topics,
  };
  const utils = render(
    <AppStateProvider value={value}>
      <AlertsProvider value={alerts}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>{routes}</Routes>
          <Where />
        </MemoryRouter>
      </AlertsProvider>
    </AppStateProvider>,
  );
  return {
    ...utils,
    feed,
    collections,
    queue,
    senders,
    catalogue,
    settings,
    reader: r,
    display: d,
    shares,
    adminApi,
  };
}

export const where = () => document.querySelector('[data-testid="where"]')?.textContent;

export const routeAll = (element: ReactNode) => <Route path="*" element={element} />;
