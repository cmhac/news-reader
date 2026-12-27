import { Button, CloseIcon } from '@news-reader/ui';
import { useRef, useState, type PointerEvent } from 'react';

/** How far a popup must be dragged to go: sideways, or down (spec 131). */
const SWIPE_X = 48;
const SWIPE_Y = 32;
/** Movement smaller than this is still a press. */
const SLOP = 8;

export interface PopupBarProps {
  text: string;
  /** Undo, Open and the like. */
  action?: { label: string; onClick: () => void };
  /** Hides the popup. What it reported stays done. */
  onDismiss: () => void;
  error?: boolean;
}

/** The short popup at the bottom of a screen: Close, Escape or a swipe takes it away (spec 131). */
export function PopupBar({ text, action, onDismiss, error = false }: PopupBarProps) {
  const bar = useRef<HTMLDivElement>(null);
  /** Where focus was before it came into the popup. */
  const from = useRef<HTMLElement | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const [offset, setOffset] = useState<{ x: number; y: number } | null>(null);

  const dismiss = () => {
    if (bar.current?.contains(document.activeElement)) from.current?.focus();
    onDismiss();
  };

  /** How far the pointer has gone; up does not count. */
  const moved = (e: PointerEvent, at: { x: number; y: number }) => ({
    x: e.clientX - at.x,
    y: Math.max(0, e.clientY - at.y),
  });

  const release = () => {
    start.current = null;
    setOffset(null);
  };

  return (
    <div
      ref={bar}
      role={error ? 'alert' : 'status'}
      className="nr-undo"
      style={offset ? { transform: `translate(${offset.x}px, ${offset.y}px)` } : undefined}
      onFocus={(e) => {
        const before = e.relatedTarget as HTMLElement | null;
        if (!e.currentTarget.contains(before)) from.current = before;
      }}
      // A press must not take focus from a text box: the keyboard would close and move the popup
      // out from under the finger (spec 132).
      onMouseDown={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        dismiss();
      }}
      onPointerDown={(e) => {
        swiped.current = false;
        // E-reader has no motion: there the button is the way.
        if (e.button !== 0 || document.documentElement.getAttribute('data-mode') === 'eink') return;
        start.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        if (!start.current) return;
        const by = moved(e, start.current);
        if (!swiped.current) {
          if (Math.hypot(by.x, by.y) <= SLOP) return;
          swiped.current = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }
        setOffset(by);
      }}
      onPointerUp={(e) => {
        if (!start.current) return;
        const by = moved(e, start.current);
        release();
        if (Math.abs(by.x) > SWIPE_X || by.y > SWIPE_Y) dismiss();
      }}
      onPointerCancel={release}
      onClickCapture={(e) => {
        // A drag that started on a button is not a press. Keyboard clicks have no detail.
        if (!swiped.current || e.detail === 0) return;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <span>{text}</span>
      {action ? <Button onClick={action.onClick}>{action.label}</Button> : null}
      <button type="button" className="nr-undo__close" aria-label="Close" onClick={dismiss}>
        <CloseIcon />
      </button>
    </div>
  );
}
