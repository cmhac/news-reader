import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { vi } from 'vitest';

type Mock = ReturnType<typeof vi.fn>;
type Listener = (event: string, session: Session | null) => void;

export interface FakeClient {
  client: SupabaseClient;
  emit: (event: string, session: Session | null) => void;
  auth: {
    signInWithOAuth: Mock;
    linkIdentity: Mock;
    unlinkIdentity: Mock;
    signInWithOtp: Mock;
    verifyOtp: Mock;
    signOut: Mock;
    getUserIdentities: Mock;
    onAuthStateChange: Mock;
  };
  rpc: Mock;
  unsubscribe: Mock;
  setRow: (row: Record<string, unknown> | null) => void;
}

export function fakeClient(identities: { provider: string }[] = []): FakeClient {
  const listeners: Listener[] = [];
  const unsubscribe = vi.fn();
  let row: Record<string, unknown> | null = null;
  const auth = {
    signInWithOAuth: vi.fn(async () => ({ error: null })),
    linkIdentity: vi.fn(async () => ({ error: null })),
    unlinkIdentity: vi.fn(async () => ({ error: null })),
    signInWithOtp: vi.fn(async () => ({ error: null })),
    verifyOtp: vi.fn(async () => ({ data: {}, error: null })),
    signOut: vi.fn(async () => ({ error: null })),
    getUserIdentities: vi.fn(async () => ({ data: { identities } })),
    onAuthStateChange: vi.fn((listener: Listener) => {
      listeners.push(listener);
      return { data: { subscription: { unsubscribe } } };
    }),
  };
  const rpc = vi.fn(async () => ({ error: null }));
  const client = {
    auth,
    rpc,
    from: () => ({ select: () => ({ maybeSingle: async () => ({ data: row }) }) }),
  } as unknown as SupabaseClient;
  return {
    client,
    emit: (event, session) => listeners.forEach((listener) => listener(event, session)),
    auth,
    rpc,
    unsubscribe,
    setRow: (next) => {
      row = next;
    },
  };
}

export const REFRESH = 'refresh-token-SECRET';
export const ACCESS = 'google-access-SECRET';

export function googleSession(
  over: Partial<Session> = {},
  email: string | null = 'chris@gmail.com',
): Session {
  return {
    access_token: 'supabase-access',
    refresh_token: 'supabase-refresh',
    expires_in: 3600,
    token_type: 'bearer',
    provider_token: ACCESS,
    provider_refresh_token: REFRESH,
    user: {
      id: 'u1',
      email: 'chris@gmail.com',
      identities: email ? [{ provider: 'google', identity_data: { email } }] : [],
    },
    ...over,
  } as unknown as Session;
}
