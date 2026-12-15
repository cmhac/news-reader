import type { SupabaseClient } from '@supabase/supabase-js';
import { createAuthClient } from '../auth/supabase';
import { supabaseAdminApi, type AdminApi } from './adminApi';
import { supabaseCatalogueApi, type CatalogueApi } from './catalogueApi';
import { demoAdminApi } from './demoAdmin';
import { demoFeedApi, demoNewsletterApi } from './demoApi';
import { demoCatalogueApi, demoSettingsApi } from './demoCatalogue';
import { DEMO_OUTLETS } from './demoData';
import { supabaseFeedApi, type FeedApi } from './feedApi';
import { supabaseSettingsApi, type SettingsApi } from './settingsApi';
import { supabaseNewsletterApi, type NewsletterApi } from './sendersApi';
import { demoShareApi, supabaseShareApi, type ShareApi } from './shareApi';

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
}

export type Backend =
  | ({ kind: 'supabase'; client: SupabaseClient } & Services)
  | ({ kind: 'demo'; variant?: DemoVariant } & Services)
  | { kind: 'error'; message: string };

/**
 * Sample-app variants chosen with `?demo=` when the app starts, so recordings and checks can
 * show states the default sample hides: `reader` signs in a reader who is not an administrator,
 * `unsaved` makes saving the display mode fail, and `onboarding` is a new reader who has not
 * set up yet: no outlets chosen, setup not started (spec 062). `discover` is a reader who follows
 * two outlets, so Discover has cards to show (spec 084).
 */
export type DemoVariant = 'admin' | 'reader' | 'unsaved' | 'onboarding' | 'discover';

/** The outlets the `discover` sample reader follows. */
const DISCOVER_FOLLOWS = ['demo-outlet-2', 'demo-outlet-5'];
const VARIANTS: readonly DemoVariant[] = ['reader', 'unsaved', 'onboarding', 'discover'];

export const demoVariant = (search: string): DemoVariant => {
  const value = new URLSearchParams(search).get('demo');
  return VARIANTS.find((v) => v === value) ?? 'admin';
};

/** The sample app's services; hiding an outlet in the catalogue hides it in the feed. */
export function demoServices(now: Date = new Date(), variant: DemoVariant = 'admin'): Services {
  const fresh = variant === 'onboarding';
  const hidden = new Set<string>(
    fresh || variant === 'discover'
      ? DEMO_OUTLETS.map((o) => o.id).filter(
          (id) => variant !== 'discover' || !DISCOVER_FOLLOWS.includes(id),
        )
      : [],
  );
  const feed = demoFeedApi(now, hidden);
  return {
    feed,
    senders: demoNewsletterApi(now, feed),
    shares: demoShareApi(feed),
    catalogue: demoCatalogueApi(now, hidden, variant !== 'reader' && variant !== 'discover'),
    adminApi: demoAdminApi(now, variant !== 'reader' && variant !== 'discover'),
    settings: demoSettingsApi(
      variant === 'unsaved',
      fresh ? { state: 'not_started', step: null } : undefined,
    ),
  };
}

export function supabaseServices(client: SupabaseClient): Services {
  return {
    feed: supabaseFeedApi(client),
    senders: supabaseNewsletterApi(client),
    shares: supabaseShareApi(client),
    catalogue: supabaseCatalogueApi(client),
    adminApi: supabaseAdminApi(client),
    settings: supabaseSettingsApi(client),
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
    return { kind: 'demo', variant, ...demoServices(new Date(), variant) };
  }
  try {
    const client = make(env);
    return { kind: 'supabase', client, ...supabaseServices(client) };
  } catch (error) {
    return { kind: 'error', message: (error as Error).message };
  }
}
