import { EyeOffIcon, StackIcon } from '@news-reader/ui';
import type { KeyboardEvent, MouseEvent } from 'react';
import type { FeedItemView } from '../feed/model';

export interface NewsletterLineProps {
  item: FeedItemView;
  /** It is in the reading queue (spec 149). */
  queued?: boolean;
  onOpen: () => void;
  /** Item actions without opening: right click, long press, the menu key or Shift+F10. */
  onMenu: () => void;
}

/** A newsletter under Earlier, in one line: its name and subject (spec 139 FR-008). */
export function NewsletterLine({ item, queued = false, onOpen, onMenu }: NewsletterLineProps) {
  const { source, headline } = item.model;
  const read = item.model.read || item.hidden;
  return (
    <button
      type="button"
      className="nr-letterline"
      data-read={read}
      onClick={onOpen}
      onContextMenu={(event: MouseEvent) => {
        event.preventDefault();
        onMenu();
      }}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
        event.preventDefault();
        onMenu();
      }}
    >
      <span className="nr-sr-only">{read ? 'Newsletter' : 'Newsletter Unread'}</span>
      {item.hidden ? (
        <>
          <EyeOffIcon />
          <span className="nr-sr-only">Hidden</span>
        </>
      ) : null}
      <span className="nr-letterline__source">{source}</span>
      <span className="nr-letterline__subject">{headline}</span>
      {queued ? (
        <span className="nr-letterline__queued">
          <StackIcon filled />
          <span className="nr-sr-only">In queue</span>
        </span>
      ) : null}
    </button>
  );
}
