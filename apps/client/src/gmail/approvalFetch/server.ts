import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * The two server steps of a quick fetch (spec 089, contracts/edge-function.md), through the
 * `gmail-approval` function with the reader's own session: a fresh read-only Google token, and the
 * sizes of a letter's remote pictures (so the reader's device never contacts senders' servers).
 */

export type TokenFailure = 'signed-out' | 'refused' | 'not-connected' | 'unavailable';
export type TokenResult = { token: string } | { failure: TokenFailure };
export type Sizes = Record<string, [number, number]>;

export interface ApprovalServer {
  token(): Promise<TokenResult>;
  measure(urls: string[]): Promise<Sizes>;
}

const FUNCTION = 'gmail-approval';

function failureOf(error: unknown): TokenFailure {
  const status = (error as { context?: { status?: unknown } }).context?.status;
  if (status === 401) return 'signed-out';
  if (status === 403) return 'refused';
  if (status === 409) return 'not-connected';
  return 'unavailable';
}

export function supabaseApprovalServer(client: SupabaseClient): ApprovalServer {
  return {
    async token() {
      try {
        const { data, error } = await client.functions.invoke(FUNCTION, {
          body: { action: 'token' },
        });
        if (error) return { failure: failureOf(error) };
        const token = (data as { access_token?: unknown } | null)?.access_token;
        return typeof token === 'string' && token !== '' ? { token } : { failure: 'unavailable' };
      } catch {
        return { failure: 'unavailable' };
      }
    },
    async measure(urls) {
      if (urls.length === 0) return {};
      try {
        const { data, error } = await client.functions.invoke(FUNCTION, {
          body: { action: 'measure', urls },
        });
        const sizes = (data as { sizes?: unknown } | null)?.sizes;
        return !error && sizes && typeof sizes === 'object' ? (sizes as Sizes) : {};
      } catch {
        return {};
      }
    },
  };
}
