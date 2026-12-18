import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import type { FirstPassRecord, NewsletterApi } from '../../data/sendersApi';
import { appGmailBudget } from '../budget';
import { gmailRest } from './gmailRest';
import { runFirstPass, type FirstPassProgress } from './runFirstPass';
import { supabaseFirstPassStore, supabaseSenderScorer } from './store';

/**
 * Starts the first Gmail pass with Google's short-lived access token (spec 062). The token lives
 * only in this call's closure and the pass's request headers; it is dropped when the pass ends.
 */
export function startFirstPass(
  client: SupabaseClient,
  accessToken: string,
  onProgress: (progress: FirstPassProgress) => void,
  signal: AbortSignal,
): Promise<FirstPassProgress> {
  return runFirstPass({
    gmail: gmailRest(accessToken),
    store: supabaseFirstPassStore(client),
    scorer: supabaseSenderScorer(client),
    onProgress,
    signal,
    budget: appGmailBudget,
  });
}

/** The saved record as progress: only a finished pass says how far it got. */
export function progressOf(record: FirstPassRecord | null): FirstPassProgress | null {
  if (!record?.first_pass_finished_at) return null;
  return {
    status: 'done',
    checked: record.first_pass_checked ?? 0,
    senders: record.first_pass_senders ?? 0,
    backTo: record.first_pass_back_to,
  };
}

/**
 * The first pass to show: the one running in this app, or else how far the last one got (it may
 * have run on another device). Null when there is nothing to say.
 */
export function useFirstPass(
  live: FirstPassProgress | null | undefined,
  senders: Pick<NewsletterApi, 'firstPass'>,
  connected: boolean,
): FirstPassProgress | null {
  const [saved, setSaved] = useState<FirstPassProgress | null>(null);
  const running = Boolean(live && live.status !== 'skipped');
  useEffect(() => {
    if (!connected || running) return undefined;
    let on = true;
    senders.firstPass().then(
      (record) => on && setSaved(progressOf(record)),
      () => undefined,
    );
    return () => {
      on = false;
    };
  }, [senders, connected, running]);
  if (live && running) return live;
  return connected ? saved : null;
}
