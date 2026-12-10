import { isAuthPKCECodeVerifierMissingError, type SupabaseClient } from '@supabase/supabase-js';
import { readReturnError, type Outcome } from '../auth/google';
import type { AppLinkReturn } from './appLink';

export type ReturnResult = Exclude<Outcome, { kind: 'none' | 'connected' }> | { kind: 'signed-in' };

/**
 * Finishes a sign-in return in a shell (contracts/app-link.md): an error becomes its message, a
 * code is exchanged for a session with the secret this device kept. The same return is handled
 * once (data-model.md, Return.lastHandled); null means nothing to do.
 */
export function createReturnHandler(client: SupabaseClient) {
  let lastHandled: string | null = null;
  return async (link: AppLinkReturn): Promise<ReturnResult | null> => {
    const key = `${link.search}${link.hash}`;
    if (key === lastHandled) return null;
    lastHandled = key;
    const error = readReturnError(link.search, link.hash);
    if (error.kind !== 'none') return error as ReturnResult;
    const code = new URLSearchParams(link.search).get('code');
    if (!code) return null;
    const { error: failed } = await client.auth.exchangeCodeForSession(code);
    if (!failed) return { kind: 'signed-in' };
    return isAuthPKCECodeVerifierMissingError(failed)
      ? { kind: 'wrong-device' }
      : { kind: 'link-invalid' };
  };
}
