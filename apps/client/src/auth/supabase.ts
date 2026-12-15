import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { inShell } from '../native/appLink';
import { SUSPENDED_PATH, suspensionFetch } from './suspended';

type Env = Record<string, string | undefined>;

/** Builds the browser client. Both values are public by design; only their names are reported when missing. */
export function createAuthClient(env: Env = import.meta.env as Env): SupabaseClient {
  const missing = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'].filter((n) => !env[n]);
  if (missing.length > 0) {
    throw new Error(`Missing configuration: ${missing.join(', ')}`);
  }
  // Shells use the code flow and finish returns themselves (spec 028 research R2); browsers keep
  // the defaults.
  const auth = inShell() ? { flowType: 'pkce' as const, detectSessionInUrl: false } : undefined;
  // A suspended account is signed out here and sent to the sign-in page (spec 078).
  const client: SupabaseClient = createClient(
    env.VITE_SUPABASE_URL as string,
    env.VITE_SUPABASE_PUBLISHABLE_KEY as string,
    {
      ...(auth ? { auth } : {}),
      global: {
        fetch: suspensionFetch(
          (...a) => fetch(...a),
          () => leave(client),
        ),
      },
    },
  );
  return client;
}

/** Signs a suspended reader out on this device only (no network call) and opens sign-in. */
export function leave(
  client: SupabaseClient,
  go: (path: string) => void = (p) => window.location.assign(p),
) {
  void client.auth.signOut({ scope: 'local' }).finally(() => go(SUSPENDED_PATH));
}

let shared: SupabaseClient | undefined;

export function getClient(): SupabaseClient {
  shared ??= createAuthClient();
  return shared;
}
