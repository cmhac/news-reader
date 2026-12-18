import { useCallback, useEffect, useRef, useState } from 'react';
import type { GmailSenderMatch, NewsletterApi } from '../data/sendersApi';
import { MIN_TERM, termText } from '../gmail/senderSearch/search';

/** The Gmail half of "Search your senders and Gmail" (spec 095 FR-014, contracts/ui.md). */
export type GmailSearchState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ok'; senders: GmailSenderMatch[] }
  | { status: 'failed' }
  | { status: 'reconnect' };

/** Gmail is asked only after this pause in typing, or at once on Search. */
export const PAUSE_MS = 400;

/**
 * Searches Gmail for the term after a pause; `now` searches at once (Search key, Try again). A
 * newer term stops an older search. Results live only in this state and are dropped when the term
 * is cleared or the screen closes (FR-017).
 */
export function useGmailSearch(
  search: NewsletterApi['searchGmail'],
  term: string,
  known: (address: string, name: string | null) => boolean,
): { state: GmailSearchState; now: () => void } {
  const [state, setState] = useState<GmailSearchState>({ status: 'idle' });
  const knownRef = useRef(known);
  knownRef.current = known;
  const running = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const text = termText(term);
  const enabled = Boolean(search) && text.length >= MIN_TERM;

  const stop = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    running.current?.abort();
    running.current = null;
  }, []);

  const start = useCallback(() => {
    stop();
    if (!search || !enabled) return;
    const controller = new AbortController();
    running.current = controller;
    setState({ status: 'loading' });
    void search(text, (a, n) => knownRef.current(a, n), controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      running.current = null;
      setState(result);
    });
  }, [enabled, search, stop, text]);

  useEffect(() => {
    stop();
    if (!enabled) {
      setState({ status: 'idle' });
      return stop;
    }
    setState({ status: 'loading' });
    timer.current = setTimeout(start, PAUSE_MS);
    return stop;
  }, [enabled, start, stop]);

  return { state, now: start };
}
