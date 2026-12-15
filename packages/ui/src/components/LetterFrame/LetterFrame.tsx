import type { ReactNode } from 'react';
import { ActionMenu, type ActionMenuProps } from '../ActionMenu/ActionMenu';
import { ChevronLeft } from '../icons';
import '../shared.css';
import './LetterFrame.css';

export interface LetterFrameProps {
  /** "stacked" (phone): one slim bar with the sender (spec 039). "toolbar" (desktop): Feed bar. */
  layout?: 'stacked' | 'toolbar';
  /** The sender's name, shown in the phone bar. */
  sender?: string;
  onBackToFeed: () => void;
  /** The ⋯ button's menu of actions for this newsletter (spec 057): read state, stop following, share. */
  more: ActionMenuProps;
  /** Messages shown right under the bar, outside the scrolling newsletter. */
  notices?: ReactNode;
  /** The newsletter's sanitised HTML, shown as is. */
  children: ReactNode;
}

/**
 * The frame around an opened newsletter (spec 033): news opens in the platform's browser, so this
 * frame only ever shows newsletters and has no browser furniture (issue #61). On phones it is one
 * 48 px bar so the newsletter gets the screen (spec 039, issue #63). Pictures always load for
 * approved senders, so there are no images controls (spec 081).
 */
export function LetterFrame(props: LetterFrameProps) {
  const { layout = 'stacked', sender = 'Newsletter', children, more } = props;
  const phone = layout === 'stacked';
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
        <ActionMenu {...more} />
      </div>
      {props.notices ? <div className="nr-frame__notices">{props.notices}</div> : null}
      <div className="nr-frame__content">{children}</div>
    </div>
  );
}
