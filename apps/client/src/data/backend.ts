import type { SupabaseClient } from '@supabase/supabase-js';
import { createAuthClient } from '../auth/supabase';
import { demoFeedApi } from './demoApi';
import { supabaseFeedApi, type FeedApi } from './feedApi';

type Env = Record<string, string | undefined>;

export type Backend =
  | { kind: 'supabase'; client: SupabaseClient; feed: FeedApi }
  | { kind: 'demo'; feed: FeedApi }
  | { kind: 'error'; message: string };

/**
 * Supabase when it is configured. A development build with no configuration gets the in-memory
 * sample feed, so the layout gates and recordings have screens to check; a production build
 * says which setting is missing.
 */
export function chooseBackend(
  env: Env = import.meta.env as Env,
  dev: boolean = import.meta.env.DEV,
  make: (env: Env) => SupabaseClient = createAuthClient,
): Backend {
  const configured = Boolean(env.VITE_SUPABASE_URL || env.VITE_SUPABASE_PUBLISHABLE_KEY);
  if (!configured && dev) return { kind: 'demo', feed: demoFeedApi() };
  try {
    const client = make(env);
    return { kind: 'supabase', client, feed: supabaseFeedApi(client) };
  } catch (error) {
    return { kind: 'error', message: (error as Error).message };
  }
}
