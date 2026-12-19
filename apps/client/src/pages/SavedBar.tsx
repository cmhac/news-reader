import { Button } from '@news-reader/ui';
import { useEffect, useRef } from 'react';

/** How long the bar stays (spec 110 contracts/ui.md, bars). */
export const BAR_MS = 6_000;

export interface SavedBarProps {
  /** "Saved", or "Added to <name>". */
  text: string;
  /** "Add to collection", or "Open". */
  action: string;
  onAction: () => void;
  /** The bar went away by itself. */
  onTimeout: () => void;
  ms?: number;
}

/** A short bar after saving or filing, with one action (spec 110 FR-005). Looks like the undo bar. */
export function SavedBar({ text, action, onAction, onTimeout, ms = BAR_MS }: SavedBarProps) {
  const gone = useRef(onTimeout);
  gone.current = onTimeout;
  useEffect(() => {
    const timer = window.setTimeout(() => gone.current(), ms);
    return () => window.clearTimeout(timer);
  }, [text, ms]);
  return (
    <div role="status" className="nr-undo">
      <span>{text}</span>
      <Button onClick={onAction}>{action}</Button>
    </div>
  );
}
