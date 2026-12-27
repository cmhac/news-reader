import { useEffect, useRef } from 'react';
import { PopupBar } from './PopupBar';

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
  /** The reader closed it (spec 131). */
  onDismiss: () => void;
}

/** A short bar after saving or filing, with one action (spec 110 FR-005). Looks like the undo bar. */
export function SavedBar({
  text,
  action,
  onAction,
  onTimeout,
  onDismiss,
  ms = BAR_MS,
}: SavedBarProps) {
  const gone = useRef(onTimeout);
  gone.current = onTimeout;
  useEffect(() => {
    const timer = window.setTimeout(() => gone.current(), ms);
    return () => window.clearTimeout(timer);
  }, [text, ms]);
  return (
    <PopupBar text={text} action={{ label: action, onClick: onAction }} onDismiss={onDismiss} />
  );
}
