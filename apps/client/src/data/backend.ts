import type { SupabaseClient } from '@supabase/supabase-js';
import { createAuthClient } from '../auth/supabase';
import { blueskyDirectory, type Directory } from './bluesky';
import { supabaseCatalogueApi, type CatalogueApi } from './catalogueApi';
import { demoFeedApi } from './demoApi';
import { demoCatalogueApi, demoDirectory, demoSettingsApi } from './demoCatalogue';
import { supabaseFeedApi, type FeedApi } from './feedApi';
import { supabaseSettingsApi, type SettingsApi } from './settingsApi';

type Env = Record<string, string | undefined>;

/** Everything the screens read and change. */
export interface Services {
  feed: FeedApi;
  catalogue: CatalogueApi;
  settings: SettingsApi;
  directory: Directory;
}

export type Backend =
  | ({ kind: 'supabase'; client: SupabaseClient } & Services)
  | ({ kind: 'demo' } & Services)
  | { kind: 'error'; message: string };

/** The sample app's services; hiding an outlet in the catalogue hides it in the feed. */
export function demoServices(now: Date = new Date()): Services {
  const hidden = new Set<string>();
  return {
    feed: demoFeedApi(now, hidden),
    catalogue: demoCatalogueApi(now, hidden),
    settings: demoSettingsApi(),
    directory: demoDirectory(),
  };
}

export function supabaseServices(client: SupabaseClient): Services {
  return {
    feed: supabaseFeedApi(client),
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
): Backend {
  const configured = Boolean(env.VITE_SUPABASE_URL || env.VITE_SUPABASE_PUBLISHABLE_KEY);
  if (!configured && dev) return { kind: 'demo', ...demoServices() };
  try {
    const client = make(env);
    return { kind: 'supabase', client, ...supabaseServices(client) };
  } catch (error) {
    return { kind: 'error', message: (error as Error).message };
  }
}
