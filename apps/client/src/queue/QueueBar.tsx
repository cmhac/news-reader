import { useEffect } from 'react';
import { inFront } from '../native/inFront';
import { PopupBar } from '../pages/PopupBar';
import { BAR_MS } from '../pages/SavedBar';
import { useQueueData, type QueueStore } from './queueStore';

const TICK_MS = 250;

/** Another bar at the bottom of the same screen. */
export interface OtherBar {
  on: boolean;
  clear: () => void;
}

export interface QueueBarProps {
  store: QueueStore;
  /** An open newsletter covers the list: what was read waits until the reader is back (FR-023). */
  covered?: boolean;
  /** Only the newest bar shows, so this one takes their place and they take its place. */
  others?: readonly OtherBar[];
}

/** What just happened to the queue, with Undo, for 6 seconds that the reader can see (spec 149). */
export function QueueBar({ store, covered = false, others = [] }: QueueBarProps) {
  const { notice } = useQueueData(store);
  const id = notice?.id;
  const waits = covered && notice?.read === true;
  const read = notice?.read === true;
  // Another screen starts without it.
  useEffect(() => () => store.dismiss(), [store]);
  const other = others.some((bar) => bar.on);
  useEffect(() => {
    if (id !== undefined && !waits) for (const bar of others) if (bar.on) bar.clear();
    // Only when a message comes on screen.
  }, [id, waits]);
  useEffect(() => {
    if (other && !waits) store.dismiss();
    // Only when another bar comes on screen.
  }, [other, store]);
  useEffect(() => {
    if (id === undefined || waits) return;
    let shown = 0;
    const timer = window.setInterval(() => {
      // An article opens over the app, in another tab or in another window.
      if (!inFront() || (read && !document.hasFocus())) return;
      shown += TICK_MS;
      if (shown >= BAR_MS) store.dismiss();
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [id, waits, read, store]);
  if (!notice || waits) return null;
  return (
    <PopupBar
      text={notice.text}
      error={notice.error}
      action={notice.undo ? { label: 'Undo', onClick: notice.undo } : undefined}
      onDismiss={store.dismiss}
    />
  );
}
