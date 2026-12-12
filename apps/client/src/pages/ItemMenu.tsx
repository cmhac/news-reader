import { EyeOffIcon } from '@news-reader/ui';
import { useEffect, useRef } from 'react';
import type { FeedItemView } from '../feed/model';

export interface ItemMenuProps {
  item: FeedItemView;
  onToggleRead: () => void;
  onOpen: () => void;
  onShare: () => void;
  /** Hides the item from the feed, or shows it again when it is hidden (spec 043). */
  onToggleHidden: () => void;
  onClose: () => void;
  /** The label for opening news: a new tab on the web, the browser view or browser in the apps. */
  openLabel?: string;
}

/** Item actions without opening it: read state, open, share, hide. */
export function ItemMenu({
  item,
  onToggleRead,
  onOpen,
  onShare,
  onToggleHidden,
  onClose,
  openLabel = 'Open in new tab',
}: ItemMenuProps) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);
  const read = item.model.read;
  const act = (fn: () => void) => () => {
    fn();
    onClose();
  };
  return (
    <>
      <button type="button" className="nr-backdrop" aria-label="Close the menu" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Actions for ${item.model.headline}`}
        className="nr-panel nr-panel--bottom"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
      >
        <p className="nr-text">
          Long press, right click, the ⋯ button, or the menu key on a focused item.
        </p>
        <button ref={first} type="button" className="nr-row" onClick={act(onToggleRead)}>
          {read ? 'Mark unread' : 'Mark read'}
        </button>
        <button type="button" className="nr-row" onClick={act(onOpen)}>
          {item.model.kind === 'newsletter' ? 'Open' : openLabel}
        </button>
        <button type="button" className="nr-row" onClick={act(onShare)}>
          Share
        </button>
        <button type="button" className="nr-row nr-row--icon" onClick={act(onToggleHidden)}>
          <EyeOffIcon />
          {item.hidden ? 'Unhide' : 'Hide'}
        </button>
      </div>
    </>
  );
}
