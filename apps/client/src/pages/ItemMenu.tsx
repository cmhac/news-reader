import {
  BookmarkIcon,
  ExternalIcon,
  EyeOffIcon,
  LinkOffIcon,
  MailOpenIcon,
  MailUnreadIcon,
  ShareIcon,
  StopFollowingIcon,
  UnsaveIcon,
} from '@news-reader/ui';
import { useEffect, useRef } from 'react';
import type { FeedItemView } from '../feed/model';

export interface ItemMenuProps {
  item: FeedItemView;
  onToggleRead: () => void;
  onOpen: () => void;
  onShare: () => void;
  /** A newsletter with a live public link: Share public link and Stop sharing (spec 057). */
  shared?: boolean;
  onStopSharing?: () => void;
  /** Newsletters only (spec 057): reject the sender, after the confirm dialog. */
  onStopFollowing?: () => void;
  /** Hides the item from the feed, or shows it again when it is hidden (spec 043). Left out on
   * screens with no hiding (Saved). */
  onToggleHidden?: () => void;
  /** Newsletters only (spec 100): save it for later, or unsave it. */
  onToggleSaved?: () => void;
  /** The newsletter is saved: the row says Unsave. */
  saved?: boolean;
  onClose: () => void;
  /** The label for opening news: a new tab on the web, the browser view or browser in the apps. */
  openLabel?: string;
}

/** Item actions without opening it: read state, open, share, hide, and for newsletters save and stop following. */
export function ItemMenu({
  item,
  onToggleRead,
  onOpen,
  onShare,
  shared = false,
  onStopSharing,
  onStopFollowing,
  onToggleHidden,
  onToggleSaved,
  saved = false,
  onClose,
  openLabel = 'Open in new tab',
}: ItemMenuProps) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);
  const read = item.model.read;
  const letter = item.model.kind === 'newsletter';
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
        <button
          ref={first}
          type="button"
          className="nr-row nr-row--icon"
          onClick={act(onToggleRead)}
        >
          {read ? <MailUnreadIcon /> : <MailOpenIcon />}
          {read ? 'Mark unread' : 'Mark read'}
        </button>
        <button type="button" className="nr-row nr-row--icon" onClick={act(onOpen)}>
          <ExternalIcon />
          {letter ? 'Open' : openLabel}
        </button>
        {letter && onToggleSaved ? (
          <button type="button" className="nr-row nr-row--icon" onClick={act(onToggleSaved)}>
            {saved ? <UnsaveIcon /> : <BookmarkIcon />}
            {saved ? 'Unsave' : 'Save'}
          </button>
        ) : null}
        <button type="button" className="nr-row nr-row--icon" onClick={act(onShare)}>
          <ShareIcon />
          {letter && shared ? 'Share public link' : 'Share'}
        </button>
        {letter && shared && onStopSharing ? (
          <button type="button" className="nr-row nr-row--icon" onClick={act(onStopSharing)}>
            <LinkOffIcon />
            Stop sharing
          </button>
        ) : null}
        {onToggleHidden ? (
          <button type="button" className="nr-row nr-row--icon" onClick={act(onToggleHidden)}>
            <EyeOffIcon />
            {item.hidden ? 'Unhide' : 'Hide'}
          </button>
        ) : null}
        {letter && onStopFollowing ? (
          <button type="button" className="nr-row nr-row--icon" onClick={act(onStopFollowing)}>
            <StopFollowingIcon />
            Stop following this newsletter
          </button>
        ) : null}
      </div>
    </>
  );
}
