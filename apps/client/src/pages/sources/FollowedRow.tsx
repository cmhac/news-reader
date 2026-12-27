import { ActionMenu, FeedIcon, SourceLogo, StopFollowingIcon } from '@news-reader/ui';
import { useRef, useState, type ReactNode, type TouchEvent } from 'react';
import { SWIPE_SLOP } from '../SwipeRow';

/** How far (px) a row slides to show its Stop following button. */
export const REVEAL_WIDTH = 132;

export interface FollowedRowProps {
  name: string;
  /** The outlet's Bluesky profile picture (spec 038); initials when null. */
  logo?: string | null;
  /** The outlet is no longer collected: the row says "No new stories". */
  inactive: boolean;
  /** A newsletter (spec 092) or a news outlet (default): sets the logo colour and menu wording. */
  kind?: 'news' | 'newsletter';
  /** A line under the name, such as "3 unread" or "No newsletters yet"; wins over `inactive`. */
  meta?: ReactNode;
  /** Unread items, at the end of the row; nothing when zero or missing (spec 122 FR-003). */
  count?: number;
  /** Touch screens slide the row to reveal Stop following; others get the ⋯ menu (research R3). */
  coarse: boolean;
  onOpen: () => void;
  onStop: () => void;
}

/**
 * An outlet the reader follows, on Sources (spec 084). The row opens the outlet's stories. On a
 * touch screen a left swipe reveals Stop following (the button also opens the row when it gets
 * keyboard focus); with a mouse the ⋯ menu offers Open its stories and Stop following.
 */
export function FollowedRow({
  name,
  logo,
  inactive,
  kind = 'news',
  meta,
  count,
  coarse,
  onOpen,
  onStop,
}: FollowedRowProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [dx, setDx] = useState<number | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const mode = useRef<'idle' | 'swipe' | 'scroll'>('idle');

  const base = open ? -REVEAL_WIDTH : 0;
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
    event.stopPropagation();
    setDx(Math.max(-REVEAL_WIDTH, Math.min(0, base + x)));
  };
  const onTouchEnd = () => {
    if (mode.current === 'swipe' && dx !== null) setOpen(dx < -REVEAL_WIDTH / 3);
    start.current = null;
    mode.current = 'idle';
    setDx(null);
  };

  const offset = dx ?? base;
  const note = meta ?? (inactive ? 'No new stories' : null);
  const row = (
    <button
      type="button"
      className="nr-outlet__open"
      onClick={() => (coarse && open ? setOpen(false) : onOpen())}
    >
      <SourceLogo name={name} kind={kind} src={logo} size="row" />
      <span className="nr-outlet__text">
        <span className="nr-outlet__name">{name}</span>
        {note ? <span className="nr-outlet__meta">{note}</span> : null}
      </span>
      {count ? (
        <span className="nr-outlet__count nr-count nr-count--some nr-count--newsletter">
          {count} unread
        </span>
      ) : null}
      {coarse ? (
        <span className="nr-outlet__chevron" aria-hidden="true">
          ›
        </span>
      ) : null}
    </button>
  );

  if (!coarse) {
    return (
      <div className="nr-outlet">
        <div className="nr-outlet__row">
          {row}
          <ActionMenu
            label={`More for ${name}`}
            open={menuOpen}
            onOpenChange={setMenuOpen}
            items={[
              {
                label: kind === 'newsletter' ? 'Open its newsletters' : 'Open its stories',
                icon: <FeedIcon />,
                onSelect: onOpen,
              },
              { label: 'Stop following', icon: <StopFollowingIcon />, onSelect: onStop },
            ]}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className="nr-outlet nr-outlet--swipe"
      data-open={open || undefined}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
    >
      <div
        className="nr-outlet__row nr-outlet__layer"
        style={offset ? { transform: `translateX(${offset}px)` } : undefined}
      >
        {row}
      </div>
      <button
        type="button"
        className="nr-outlet__stop"
        aria-label={`Stop following ${name}`}
        onFocus={() => setOpen(true)}
        onBlur={(event) => {
          if (!event.currentTarget.parentElement?.contains(event.relatedTarget as Node | null))
            setOpen(false);
        }}
        onClick={onStop}
      >
        Stop following
      </button>
    </div>
  );
}
