import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { inShell } from '../native/appLink';

type Env = Record<string, string | undefined>;

/** Builds the browser client. Both values are public by design; only their names are reported when missing. */
export function createAuthClient(env: Env = import.meta.env as Env): SupabaseClient {
  const missing = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'].filter((n) => !env[n]);
  if (missing.length > 0) {
    throw new Error(`Missing configuration: ${missing.join(', ')}`);
  }
  // Shells use the code flow and finish returns themselves (spec 028 research R2); browsers keep
  // the defaults.
  const options = inShell()
    ? { auth: { flowType: 'pkce' as const, detectSessionInUrl: false } }
    : {};
  return createClient(
    env.VITE_SUPABASE_URL as string,
    env.VITE_SUPABASE_PUBLISHABLE_KEY as string,
    options,
  );
}

let shared: SupabaseClient | undefined;

export function getClient(): SupabaseClient {
  shared ??= createAuthClient();
  return shared;
}
