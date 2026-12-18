import type { SupabaseClient } from '@supabase/supabase-js';
import type { FirstPassStore, ScoreReply, SenderScorer } from './runFirstPass';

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
        p_found_by: sender.finding.foundBy,
        p_model_version: sender.finding.foundBy === 'model' ? sender.finding.modelVersion : null,
        p_model_score: sender.finding.foundBy === 'model' ? sender.finding.modelScore : null,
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

/**
 * The newsletter model through the gmail-approval function's `score` action (spec 095,
 * contracts/edge-score.md), with the reader's session. Null on any failure, so the pass follows
 * the rules alone for that batch.
 */
export function supabaseSenderScorer(client: SupabaseClient): SenderScorer {
  return {
    async score(candidates) {
      try {
        const { data, error } = await client.functions.invoke('gmail-approval', {
          body: { action: 'score', candidates },
        });
        if (error) return null;
        const reply = data as Partial<ScoreReply> | null;
        if (typeof reply?.version !== 'string' || !Array.isArray(reply.results)) return null;
        const ok = reply.results.every(
          (r) => typeof r?.score === 'number' && typeof r?.suggest === 'boolean',
        );
        return ok ? { version: reply.version, results: reply.results } : null;
      } catch {
        return null;
      }
    },
  };
}
