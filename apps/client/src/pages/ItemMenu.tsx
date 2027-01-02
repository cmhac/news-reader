import {
  BookmarkIcon,
  CollectionAddIcon,
  ExternalIcon,
  EyeOffIcon,
  LinkOffIcon,
  MailOpenIcon,
  MailUnreadIcon,
  RemoveIcon,
  ShareIcon,
  SplitIcon,
  StackIcon,
  StopFollowingIcon,
  TagIcon,
  UnsaveIcon,
} from '@news-reader/ui';
import { useEffect, useRef } from 'react';
import type { FeedItemView } from '../feed/model';

export interface ItemMenuProps {
  item: FeedItemView;
  /** It is in the reading queue: the first row takes it out (spec 149). */
  queued: boolean;
  onToggleQueue: () => void;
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
  /** Save it for later, or unsave it (spec 100 newsletters, spec 108 news). */
  onToggleSaved?: () => void;
  /** The newsletter is saved: the row says Unsave. */
  saved?: boolean;
  /** Spec 110: Add to collection…, which opens the picker. */
  onAddToCollection?: () => void;
  /** Spec 110: inside a named collection, Remove from <name> (it stays saved). */
  removeFrom?: { name: string; onRemove: () => void };
  /** Spec 113: Wrong topic…, on items with topic labels. */
  onWrongTopic?: () => void;
  /** Spec 113: Not the same story, on an item folded with others. */
  onNotSameStory?: () => void;
  onClose: () => void;
  /** The label for opening news: a new tab on the web, the browser view or browser in the apps. */
  openLabel?: string;
}

/** Item actions without opening it: read state, open, save, share, hide, and for newsletters stop following. */
export function ItemMenu({
  item,
  queued,
  onToggleQueue,
  onToggleRead,
  onOpen,
  onShare,
  shared = false,
  onStopSharing,
  onStopFollowing,
  onToggleHidden,
  onToggleSaved,
  saved = false,
  onAddToCollection,
  removeFrom,
  onWrongTopic,
  onNotSameStory,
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
        <button
          ref={first}
          type="button"
          className="nr-row nr-row--icon"
          onClick={act(onToggleQueue)}
        >
          <StackIcon filled={queued} />
          {queued ? 'Remove from queue' : 'Add to queue'}
        </button>
        <button type="button" className="nr-row nr-row--icon" onClick={act(onToggleRead)}>
          {read ? <MailUnreadIcon /> : <MailOpenIcon />}
          {read ? 'Mark unread' : 'Mark read'}
        </button>
        <button type="button" className="nr-row nr-row--icon" onClick={act(onOpen)}>
          <ExternalIcon />
          {letter ? 'Open' : openLabel}
        </button>
        {onToggleSaved ? (
          <button type="button" className="nr-row nr-row--icon" onClick={act(onToggleSaved)}>
            {saved ? <UnsaveIcon /> : <BookmarkIcon />}
            {saved ? 'Unsave' : 'Save'}
          </button>
        ) : null}
        {onAddToCollection ? (
          <button type="button" className="nr-row nr-row--icon" onClick={act(onAddToCollection)}>
            <CollectionAddIcon />
            Add to collection…
          </button>
        ) : null}
        {removeFrom ? (
          <button type="button" className="nr-row nr-row--icon" onClick={act(removeFrom.onRemove)}>
            <RemoveIcon />
            Remove from {removeFrom.name}
          </button>
        ) : null}
        {onWrongTopic ? (
          <button type="button" className="nr-row nr-row--icon" onClick={act(onWrongTopic)}>
            <TagIcon />
            Wrong topic…
          </button>
        ) : null}
        {onNotSameStory ? (
          <button type="button" className="nr-row nr-row--icon" onClick={act(onNotSameStory)}>
            <SplitIcon />
            Not the same story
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
            Stop following
          </button>
        ) : null}
      </div>
    </>
  );
}
