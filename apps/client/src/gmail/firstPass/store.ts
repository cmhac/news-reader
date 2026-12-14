import type { SupabaseClient } from '@supabase/supabase-js';
import type { FirstPassStore } from './runFirstPass';

/** The first pass's records through the database functions of spec 062 (contracts/database.md). */
export function supabaseFirstPassStore(client: SupabaseClient): FirstPassStore {
  return {
    async claim() {
      const { data, error } = await client.rpc('start_gmail_first_pass');
      if (error) throw new Error('The first Gmail pass could not start.');
      return data === true;
    },
    async saveSender(sender) {
      const { error } = await client.rpc('note_first_pass_sender', {
        p_address: sender.address,
        p_display_name: sender.displayName,
        p_detected_as: sender.detectedAs,
        p_previews: sender.previews,
      });
      if (error) throw new Error('A sender could not be saved.');
    },
    async finish(record) {
      const { error } = await client.rpc('finish_gmail_first_pass', {
        p_checked: record.checked,
        p_senders: record.senders,
        p_back_to: record.backTo,
      });
      if (error) throw new Error('The first Gmail pass record could not be saved.');
    },
  };
}
