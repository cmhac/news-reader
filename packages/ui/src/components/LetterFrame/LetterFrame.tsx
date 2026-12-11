import type { ReactNode } from 'react';
import { Button } from '../Button/Button';
import { ChevronLeft, Share } from '../icons';
import '../shared.css';
import { ImagePrompt, type ImagePromptProps } from './ImagePrompt';
import './LetterFrame.css';

export interface LetterFrameProps {
  /** Whether the newsletter is read; "Mark unread" is only offered for a read item. */
  read: boolean;
  /** "stacked" (phone) and "toolbar" (desktop) both have one bar on top (spec 033 FR-013). */
  layout?: 'stacked' | 'toolbar';
  onBackToFeed: () => void;
  onMarkUnread: () => void;
  onShare: () => void;
  imagePrompt?: ImagePromptProps;
  /** The newsletter's sanitised HTML, shown as is. */
  children: ReactNode;
}

/**
 * The frame around an opened newsletter (spec 033): news opens in the platform's browser, so this
 * frame only ever shows newsletters and has no browser furniture (issue #61).
 */
export function LetterFrame(props: LetterFrameProps) {
  const { read, layout = 'stacked', children } = props;
  return (
    <div className={`nr-frame${layout === 'toolbar' ? ' nr-frame--toolbar' : ''}`}>
      <div className="nr-frame__bar">
        <button type="button" className="nr-frame__back" onClick={props.onBackToFeed}>
          <ChevronLeft />
          Feed
        </button>
        <span className="nr-frame__spacer" />
        <Button className="nr-frame__unread" onClick={props.onMarkUnread} disabled={!read}>
          Mark unread
        </Button>
        <button type="button" className="nr-frame__icon" aria-label="Share" onClick={props.onShare}>
          <Share />
        </button>
      </div>
      {props.imagePrompt ? <ImagePrompt {...props.imagePrompt} /> : null}
      <div className="nr-frame__content">{children}</div>
    </div>
  );
}
