import { useCallback, useSyncExternalStore } from 'react';
import type { FeedApi } from '../data/feedApi';

// "Show hidden items" (spec 043, moved to Settings by spec 122). Held in memory only, so it is off
// again when News reader is reopened; keyed by the feed it applies to.
const on = new WeakSet<FeedApi>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useShowHidden(feed: FeedApi): [boolean, (next: boolean) => void] {
  const shown = useSyncExternalStore(subscribe, () => on.has(feed));
  const set = useCallback(
    (next: boolean) => {
      if (next) on.add(feed);
      else on.delete(feed);
      listeners.forEach((listener) => listener());
    },
    [feed],
  );
  return [shown, set];
}
