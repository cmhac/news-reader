import { EyeOffIcon } from '@news-reader/ui';
import { useRef, useState, type ReactNode, type TouchEvent } from 'react';

/** Movement (px) before a touch counts as a swipe or a scroll. */
export const SWIPE_SLOP = 10;

export interface SwipeRowProps {
  /** "Hide", or "Unhide" for a hidden item. */
  label: string;
  /** Called when the reader lets go after dragging left past a third of the row. */
  onSwipe: () => void;
  children: ReactNode;
}

/** A feed item that hides with one left swipe on touch screens (spec 043). Vertical drags scroll as usual. */
export function SwipeRow({ label, onSwipe, children }: SwipeRowProps) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const mode = useRef<'idle' | 'swipe' | 'scroll'>('idle');
  const row = useRef<HTMLDivElement>(null);
  const [dx, setDx] = useState(0);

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
    setDx(Math.min(0, x));
  };
  const onTouchEnd = () => {
    const width = (row.current as HTMLDivElement).offsetWidth;
    if (mode.current === 'swipe' && -dx > width / 3) onSwipe();
    start.current = null;
    mode.current = 'idle';
    setDx(0);
  };

  return (
    <div
      ref={row}
      className="nr-swipe"
      data-swiping={dx < 0 || undefined}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
    >
      {dx < 0 ? (
        <div className="nr-swipe__strip" aria-hidden="true">
          <EyeOffIcon />
          {label}
        </div>
      ) : null}
      <div
        className="nr-swipe__layer"
        style={dx < 0 ? { transform: `translateX(${dx}px)` } : undefined}
      >
        {children}
      </div>
    </div>
  );
}
