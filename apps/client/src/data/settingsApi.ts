import type { Theme } from '@news-reader/contracts';
import type { SupabaseClient } from '@supabase/supabase-js';

export type { Theme };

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
