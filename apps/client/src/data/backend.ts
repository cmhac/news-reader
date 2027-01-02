import type { SupabaseClient } from '@supabase/supabase-js';
import { demoAlertsApi, supabaseAlertsApi, type AlertsApi } from '../alerts/alertsApi';
import { createAuthClient } from '../auth/supabase';
import { demoCollectionsApi, supabaseCollectionsApi, type CollectionsApi } from './collectionsApi';
import { supabaseAdminApi, type AdminApi } from './adminApi';
import { supabaseCatalogueApi, type CatalogueApi } from './catalogueApi';
import { demoAdminApi } from './demoAdmin';
import { demoFeedApi, demoNewsletterApi, demoTopicsApi } from './demoApi';
import { demoCatalogueApi, demoSettingsApi } from './demoCatalogue';
import { DEMO_OUTLETS } from './demoData';
import { supabaseFeedApi, type FeedApi } from './feedApi';
import { DEMO_QUEUE, demoQueueApi, supabaseQueueApi, type QueueApi } from './queueApi';
import { supabaseSettingsApi, type SettingsApi } from './settingsApi';
import { supabaseNewsletterApi, type NewsletterApi } from './sendersApi';
import { demoShareApi, supabaseShareApi, type ShareApi } from './shareApi';
import { supabaseTopicsApi, type TopicsApi } from './topicsApi';

type Env = Record<string, string | undefined>;

/** Everything the screens read and change. */
export interface Services {
  feed: FeedApi;
  catalogue: CatalogueApi;
  settings: SettingsApi;
  /** Newsletter senders and the image setting (spec 025). */
  senders: NewsletterApi;
  /** Public newsletter links (spec 057). */
  shares: ShareApi;
  /** The admin section: outlets, runs, users (spec 078). The server checks the role. */
  adminApi: AdminApi;
  /** Push alerts and the unread badge (spec 102). */
  alerts: AlertsApi;
  /** Named collections of saved items (spec 110). */
  collections: CollectionsApi;
  /** What the reader wants to read next (spec 149). */
  queue: QueueApi;
  /** Topic labels, the topic bar and story groups (spec 113). */
  topics: TopicsApi;
}

export type Backend =
  | ({ kind: 'supabase'; client: SupabaseClient } & Services)
  | ({ kind: 'demo'; variant?: DemoVariant; alertsDemo?: AlertsDemo } & Services)
  | { kind: 'error'; message: string };

/**
 * Sample-app variants chosen with `?demo=` when the app starts, so recordings and checks can
 * show states the default sample hides: `reader` signs in a reader who is not an administrator,
 * `unsaved` makes saving the display mode fail, and `onboarding` is a new reader who has not
 * set up yet: no outlets chosen, setup not started (spec 062). `discover` is a reader who follows
 * two outlets, so Discover has cards to show (spec 084). `gmail` is a reader whose Gmail
 * connection lets News reader make changes, so Settings shows the moving switch (spec 118).
 * `trends` has trend cards in the feed, and in Admin sites found in trends and an outage (spec 141).
 * `queue` has five items in the queue (spec 149).
 */
export type DemoVariant =
  'admin' | 'reader' | 'unsaved' | 'onboarding' | 'discover' | 'gmail' | 'trends' | 'queue';

/**
 * Alert states for the sample app, chosen with `&alerts=` (spec 102): `ask` has never answered, so
 * the one-time sheet shows; `offer` has alerts on but not on this device; `blocked` and
 * `home-screen` are devices that cannot take alerts. Without it the sample reader has answered
 * Not now, so other screens are not covered by the sheet.
 */
export type AlertsDemo = 'none' | 'ask' | 'offer' | 'blocked' | 'home-screen';
const ALERTS_DEMOS: readonly AlertsDemo[] = ['ask', 'offer', 'blocked', 'home-screen'];

export const alertsDemo = (search: string): AlertsDemo => {
  const value = new URLSearchParams(search).get('alerts');
  return ALERTS_DEMOS.find((v) => v === value) ?? 'none';
};

/** The outlets the `discover` sample reader follows. */
const DISCOVER_FOLLOWS = ['demo-outlet-2', 'demo-outlet-5'];
const VARIANTS: readonly DemoVariant[] = [
  'reader',
  'unsaved',
  'onboarding',
  'discover',
  'gmail',
  'trends',
  'queue',
];

export const demoVariant = (search: string): DemoVariant => {
  const value = new URLSearchParams(search).get('demo');
  return VARIANTS.find((v) => v === value) ?? 'admin';
};

/** The sample app's services; hiding an outlet in the catalogue hides it in the feed. */
export function demoServices(
  now: Date = new Date(),
  variant: DemoVariant = 'admin',
  alerts: AlertsDemo = 'none',
): Services {
  const fresh = variant === 'onboarding';
  const hidden = new Set<string>(
    fresh || variant === 'discover'
      ? DEMO_OUTLETS.map((o) => o.id).filter(
          (id) => variant !== 'discover' || !DISCOVER_FOLLOWS.includes(id),
        )
      : [],
  );
  const feed = demoFeedApi(now, hidden, variant === 'trends');
  return {
    feed,
    collections: demoCollectionsApi(feed),
    queue: demoQueueApi(feed, () => new Date(), variant === 'queue' ? DEMO_QUEUE : []),
    topics: demoTopicsApi(feed),
    senders: demoNewsletterApi(now, feed),
    shares: demoShareApi(feed),
    catalogue: demoCatalogueApi(now, hidden, variant !== 'reader' && variant !== 'discover'),
    adminApi: demoAdminApi(
      now,
      variant !== 'reader' && variant !== 'discover',
      true,
      variant === 'trends',
    ),
    settings: demoSettingsApi(
      variant === 'unsaved',
      fresh ? { state: 'not_started', step: null } : undefined,
    ),
    // A new reader answers in setup step 5; `ask` shows the sheet; `offer` already chose alerts.
    alerts: demoAlertsApi({
      answered: !fresh && alerts !== 'ask',
      alertsOn: alerts === 'offer',
      badgeOn: alerts === 'offer',
      lastAlertAt: null,
    }),
  };
}

export function supabaseServices(client: SupabaseClient): Services {
  return {
    feed: supabaseFeedApi(client),
    collections: supabaseCollectionsApi(client),
    queue: supabaseQueueApi(client),
    topics: supabaseTopicsApi(client),
    senders: supabaseNewsletterApi(client),
    shares: supabaseShareApi(client),
    catalogue: supabaseCatalogueApi(client),
    adminApi: supabaseAdminApi(client),
    settings: supabaseSettingsApi(client),
    alerts: supabaseAlertsApi(client),
  };
}

/**
 * Supabase when it is configured. A development build with no configuration gets the in-memory
 * sample app, so the layout gates and recordings have screens to check; a production build
 * says which setting is missing.
 */
export function chooseBackend(
  env: Env = import.meta.env as Env,
  dev: boolean = import.meta.env.DEV,
  make: (env: Env) => SupabaseClient = createAuthClient,
  search: string = window.location.search,
): Backend {
  const configured = Boolean(env.VITE_SUPABASE_URL || env.VITE_SUPABASE_PUBLISHABLE_KEY);
  if (!configured && dev) {
    const variant = demoVariant(search);
    const alerts = alertsDemo(search);
    return {
      kind: 'demo',
      variant,
      alertsDemo: alerts,
      ...demoServices(new Date(), variant, alerts),
    };
  }
  try {
    const client = make(env);
    return { kind: 'supabase', client, ...supabaseServices(client) };
  } catch (error) {
    return { kind: 'error', message: (error as Error).message };
  }
}
