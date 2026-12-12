import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { NewsletterApi } from '../data/sendersApi';

/** How often the navigation badge asks for the waiting count (and on window focus). */
export const POLL_MS = 120_000;

/** Keeps the number of waiting senders; a failed check keeps the last number. */
export function useWaitingCount(api: NewsletterApi | null, pollMs = POLL_MS) {
  const [count, setCount] = useState(0);
  /** False until the first answer, so a 0 before it is not taken as "nobody waits" (spec 043). */
  const [known, setKnown] = useState(false);
  const check = useCallback(() => {
    if (!api) return;
    api.waitingCount().then(
      (n) => {
        setCount(n);
        setKnown(true);
      },
      () => undefined,
    );
  }, [api]);
  useEffect(() => {
    check();
    const timer = setInterval(check, pollMs);
    window.addEventListener('focus', check);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', check);
    };
  }, [check, pollMs]);
  return [count, setCount, known] as const;
}

export interface Waiting {
  count: number;
  /** Lets the senders screen set the badge at once after a decision. */
  set: (count: number) => void;
  /** The count has been fetched at least once. */
  known?: boolean;
}

export const WaitingContext = createContext<Waiting>({ count: 0, set: () => undefined });

export const useWaiting = () => useContext(WaitingContext);
