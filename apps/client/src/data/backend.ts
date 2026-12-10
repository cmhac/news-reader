import type { SupabaseClient } from '@supabase/supabase-js';
import { createAuthClient } from '../auth/supabase';
import { blueskyDirectory, type Directory } from './bluesky';
import { supabaseCatalogueApi, type CatalogueApi } from './catalogueApi';
import { installDemoArticle } from '../native/demoArticle';
import { demoFeedApi, demoNewsletterApi } from './demoApi';
import { demoCatalogueApi, demoDirectory, demoSettingsApi } from './demoCatalogue';
import { supabaseFeedApi, type FeedApi } from './feedApi';
import { supabaseSettingsApi, type SettingsApi } from './settingsApi';
import { supabaseNewsletterApi, type NewsletterApi } from './sendersApi';

type Env = Record<string, string | undefined>;

/** Everything the screens read and change. */
export interface Services {
  feed: FeedApi;
  catalogue: CatalogueApi;
  settings: SettingsApi;
  directory: Directory;
  /** Newsletter senders and the image setting (spec 025). */
  senders: NewsletterApi;
}

export type Backend =
  | ({ kind: 'supabase'; client: SupabaseClient } & Services)
  | ({ kind: 'demo' } & Services)
  | { kind: 'error'; message: string };

/**
 * Sample-app variants chosen with `?demo=` when the app starts, so recordings and checks can
 * show states the default sample hides: `reader` signs in a reader who is not an administrator,
 * `unsaved` makes saving the display mode fail, `article` stands in a sample native article view
 * (spec 029) so the article frame can be recorded, and `article-offline` makes its loads fail.
 */
export type DemoVariant = 'admin' | 'reader' | 'unsaved' | 'article' | 'article-offline';

export const demoVariant = (search: string): DemoVariant => {
  const value = new URLSearchParams(search).get('demo');
  return value === 'reader' ||
    value === 'unsaved' ||
    value === 'article' ||
    value === 'article-offline'
    ? value
    : 'admin';
};

/** The sample app's services; hiding an outlet in the catalogue hides it in the feed. */
export function demoServices(now: Date = new Date(), variant: DemoVariant = 'admin'): Services {
  const hidden = new Set<string>();
  const feed = demoFeedApi(now, hidden);
  return {
    feed,
    senders: demoNewsletterApi(now, feed),
    catalogue: demoCatalogueApi(now, hidden, variant !== 'reader'),
    settings: demoSettingsApi(variant === 'unsaved'),
    directory: demoDirectory(),
  };
}

export function supabaseServices(client: SupabaseClient): Services {
  return {
    feed: supabaseFeedApi(client),
    senders: supabaseNewsletterApi(client),
    catalogue: supabaseCatalogueApi(client),
    settings: supabaseSettingsApi(client),
    directory: blueskyDirectory(),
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
    if (variant.startsWith('article'))
      installDemoArticle(window, undefined, variant === 'article-offline');
    return { kind: 'demo', ...demoServices(new Date(), variant) };
  }
  try {
    const client = make(env);
    return { kind: 'supabase', client, ...supabaseServices(client) };
  } catch (error) {
    return { kind: 'error', message: (error as Error).message };
  }
}
