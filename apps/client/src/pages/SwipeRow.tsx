import { EyeOffIcon, StackIcon } from '@news-reader/ui';
import { useRef, useState, type ReactNode, type TouchEvent } from 'react';

/** Movement (px) before a touch counts as a swipe or a scroll. */
export const SWIPE_SLOP = 10;
/** A touch that starts this close (px) to the left edge belongs to the phone's Back (spec 149). */
export const EDGE_PX = 24;

export interface SwipeRowProps {
  /** Swiping left: "Hide", or "Unhide" for a hidden item. Left out where nothing can be hidden. */
  hide?: {
    label: string;
    /** Called when the reader lets go after dragging left past a third of the row. */
    onSwipe: () => void;
  };
  /** Swiping right (spec 149): puts the item in the queue, or takes it out when it is there. */
  queue: { queued: boolean; onSwipe: () => void };
  children: ReactNode;
}

/**
 * An item that hides with one left swipe and is queued with one right swipe on touch screens
 * (specs 043, 149). Vertical drags scroll as usual.
 */
export function SwipeRow({ hide, queue, children }: SwipeRowProps) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const mode = useRef<'idle' | 'swipe' | 'scroll'>('idle');
  const row = useRef<HTMLDivElement>(null);
  const [{ dx, past }, setDrag] = useState({ dx: 0, past: false });

  const onTouchStart = (event: TouchEvent) => {
    const touch = event.touches[0] as Touch;
    start.current = { x: touch.clientX, y: touch.clientY };
    mode.current = 'idle';
  };
  const onTouchMove = (event: TouchEvent) => {
    const from = start.current;
    if (!from || mode.current === 'scroll') return;
    const touch = event.touches[0] as Touch;
    const x = touch.clientX - from.x;
    const y = touch.clientY - from.y;
    if (mode.current === 'idle') {
      if (Math.max(Math.abs(x), Math.abs(y)) < SWIPE_SLOP) return;
      mode.current = Math.abs(x) > Math.abs(y) ? 'swipe' : 'scroll';
      if (mode.current === 'scroll') return;
    }
    // A sideways drag belongs to the row, not to pull to refresh.
    event.stopPropagation();
    const to = Math.max(hide ? -Infinity : 0, Math.min(from.x < EDGE_PX ? 0 : Infinity, x));
    setDrag({
      dx: to,
      past: Math.abs(to) > (row.current as HTMLDivElement).offsetWidth / 3,
    });
  };
  const settle = () => {
    start.current = null;
    mode.current = 'idle';
    setDrag({ dx: 0, past: false });
  };
  const onTouchEnd = () => {
    if (past) (dx < 0 ? hide : queue)?.onSwipe();
    settle();
  };

  return (
    <div
      ref={row}
      className="nr-swipe"
      data-swiping={dx !== 0 || undefined}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
    >
      {dx < 0 ? (
        <div className="nr-swipe__strip" aria-hidden="true">
          <EyeOffIcon />
          {hide?.label}
        </div>
      ) : null}
      {dx > 0 ? (
        <div
          className="nr-swipe__strip nr-swipe__strip--queue"
          data-past={past || undefined}
          aria-hidden="true"
        >
          <StackIcon filled={past} />
          {past ? (queue.queued ? 'Remove from queue' : 'Add to queue') : null}
        </div>
      ) : null}
      <div
        className="nr-swipe__layer"
        style={dx !== 0 ? { transform: `translateX(${dx}px)` } : undefined}
      >
        {children}
      </div>
    </div>
  );
}
