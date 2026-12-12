import type { ReactNode } from 'react';
import { Button } from '../Button/Button';
import { ChevronLeft, Share } from '../icons';
import '../shared.css';
import { ImagesBanner } from './ImagesBanner';
import { ImagesButton, type ImagesButtonProps } from './ImagesButton';
import './LetterFrame.css';

export interface LetterFrameProps {
  /** Whether the newsletter is read; "Mark unread" is only offered for a read item. */
  read: boolean;
  /** "stacked" (phone): one slim bar with the sender (spec 039). "toolbar" (desktop): Feed bar. */
  layout?: 'stacked' | 'toolbar';
  /** The sender's name, shown in the phone bar. */
  sender?: string;
  onBackToFeed: () => void;
  onMarkUnread: () => void;
  onShare: () => void;
  /**
   * The images choices: a banner under the bar while images are hidden (spec 047), else the
   * button and its menu in the bar (spec 039); none without remote images.
   */
  images?: ImagesButtonProps;
  /** Messages shown right under the bar, outside the scrolling newsletter. */
  notices?: ReactNode;
  /** The newsletter's sanitised HTML, shown as is. */
  children: ReactNode;
}

/**
 * The frame around an opened newsletter (spec 033): news opens in the platform's browser, so this
 * frame only ever shows newsletters and has no browser furniture (issue #61). On phones it is one
 * 48 px bar so the newsletter gets the screen (spec 039, issue #63).
 */
export function LetterFrame(props: LetterFrameProps) {
  const { read, layout = 'stacked', sender = 'Newsletter', children } = props;
  const phone = layout === 'stacked';
  const images = props.images;
  const hidden = images?.state === 'prompting' || images?.state === 'notice';
  return (
    <div className={`nr-frame${phone ? ' nr-frame--stacked' : ' nr-frame--toolbar'}`}>
      <div className="nr-frame__bar">
        {phone ? (
          <button
            type="button"
            className="nr-frame__icon"
            aria-label="Back to feed"
            onClick={props.onBackToFeed}
          >
            <ChevronLeft />
          </button>
        ) : (
          <button type="button" className="nr-frame__back" onClick={props.onBackToFeed}>
            <ChevronLeft />
            Feed
          </button>
        )}
        {phone ? (
          <span className="nr-frame__sender">{sender}</span>
        ) : (
          <span className="nr-frame__spacer" />
        )}
        {images && !hidden ? <ImagesButton {...images} /> : null}
        <Button className="nr-frame__unread" onClick={props.onMarkUnread} disabled={!read}>
          Mark unread
        </Button>
        <button type="button" className="nr-frame__icon" aria-label="Share" onClick={props.onShare}>
          <Share />
        </button>
      </div>
      {images && hidden ? (
        <ImagesBanner
          compact={phone}
          sender={images.sender}
          onLoadImages={images.state === 'prompting' ? images.onLoadImages : undefined}
          onAlwaysForSender={images.state === 'prompting' ? images.onAlwaysForSender : undefined}
        />
      ) : null}
      {props.notices ? <div className="nr-frame__notices">{props.notices}</div> : null}
      <div className="nr-frame__content">{children}</div>
    </div>
  );
}
