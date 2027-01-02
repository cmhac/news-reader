import { useEffect, useRef } from 'react';
import { useApp } from '../shell/AppContext';
import { queueStore, useQueueData, type QueueData, type QueueStore } from './queueStore';

/**
 * The reader's queue on this screen (spec 149). Read when the screen opens, when the
 * window gets the focus, and each time `version` changes after its first value.
 */
export function useQueue(version?: number): { store: QueueStore; data: QueueData } {
  const app = useApp() as Extract<ReturnType<typeof useApp>, { kind: 'ready' }>;
  const store = queueStore(app.queue, app.reader.signedInAs);
  const data = useQueueData(store);
  useEffect(() => void store.refresh(), [store]);
  const seen = useRef(version);
  useEffect(() => {
    if (seen.current !== undefined && seen.current !== version) void store.refresh();
    seen.current = version;
  }, [store, version]);
  useEffect(() => {
    const onFocus = () => void store.refresh();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [store]);
  return { store, data };
}
