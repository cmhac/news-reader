import type { OnboardingState, Theme } from '@news-reader/contracts';
import type { SupabaseClient } from '@supabase/supabase-js';

export type { OnboardingState, Theme };

/** Setup's six steps: welcome, outlets, topics (spec 121), Gmail, review and alerts (spec 102). */
export type OnboardingStep = 1 | 2 | 3 | 4 | 5 | 6;

export interface Onboarding {
  state: OnboardingState;
  step: OnboardingStep | null;
}

const STATES: readonly OnboardingState[] = ['not_started', 'in_progress', 'finished', 'skipped'];

/** A settings row as setup reads it; no row, or no state yet, is not started. */
export function readOnboarding(
  row: { onboarding_state?: unknown; onboarding_step?: unknown } | undefined,
): Onboarding {
  const state = (STATES as readonly unknown[]).includes(row?.onboarding_state)
    ? (row?.onboarding_state as OnboardingState)
    : 'not_started';
  const step = [1, 2, 3, 4, 5, 6].includes(row?.onboarding_step as number)
    ? (row?.onboarding_step as OnboardingStep)
    : null;
  return { state, step };
}

export const THEMES: readonly Theme[] = ['system', 'light', 'dark', 'eink'];

export const isTheme = (value: unknown): value is Theme =>
  typeof value === 'string' && (THEMES as readonly string[]).includes(value);

/** Who is signed in and how, for Settings. */
export interface AccountDetails {
  email: string;
  method: 'google' | 'email';
  since: string;
}

/** The reader's own settings row (theme) and account details. */
export interface SettingsApi {
  /** The saved theme, or null when the reader never chose one. */
  theme(): Promise<Theme | null>;
  saveTheme(theme: Theme): Promise<void>;
  account(): Promise<AccountDetails | null>;
  /** Where the reader is in setup (spec 062). */
  onboarding(): Promise<Onboarding>;
  saveOnboarding(state: OnboardingState, step?: OnboardingStep | null): Promise<void>;
}

export function supabaseSettingsApi(client: SupabaseClient): SettingsApi {
  const user = async () => (await client.auth.getSession()).data.session?.user ?? null;
  return {
    async theme() {
      const { data, error } = await client.from('reader_settings').select('theme');
      if (error) throw new Error(error.message);
      const theme = (data as { theme: unknown }[] | null)?.[0]?.theme;
      return isTheme(theme) ? theme : null;
    },
    async saveTheme(theme) {
      const me = await user();
      if (!me) throw new Error('Not signed in');
      const { error } = await client
        .from('reader_settings')
        .upsert({ owner_id: me.id, theme }, { onConflict: 'owner_id' });
      if (error) throw new Error(error.message);
    },
    async onboarding() {
      const { data, error } = await client
        .from('reader_settings')
        .select('onboarding_state,onboarding_step');
      if (error) throw new Error(error.message);
      return readOnboarding((data as Record<string, unknown>[] | null)?.[0]);
    },
    async saveOnboarding(state, step = null) {
      const { error } = await client.rpc('set_onboarding', { p_state: state, p_step: step });
      if (error) throw new Error(error.message);
    },
    async account() {
      const me = await user();
      if (!me) return null;
      return {
        email: me.email ?? '',
        method: me.app_metadata?.provider === 'google' ? 'google' : 'email',
        since: me.created_at,
      };
    },
  };
}
