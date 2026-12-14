import { SourceLogo, type SourceLogoKind } from '@news-reader/ui';
import { OutletCheck } from './OutletCheck';

export interface OutletRowProps {
  name: string;
  /** The outlet's Bluesky profile picture (spec 038); initials when null. */
  logo?: string | null;
  /** The reader did not choose this outlet for their feed (spec 062). */
  hidden: boolean;
  hideBusy: boolean;
  onOpen: () => void;
  onChosen: (chosen: boolean) => void;
}

/** The unread count's class: bold in the source's type colour when there is something unread. */
export const countClass = (unread: number, kind: SourceLogoKind) =>
  unread > 0 ? `nr-count nr-count--some nr-count--${kind}` : 'nr-count';

/** An outlet on Sources (no unread count, spec 059): open its feed and choose it for the feed (spec 062). No account controls (spec 071). */
export function OutletRow({ name, logo, hidden, hideBusy, onOpen, onChosen }: OutletRowProps) {
  return (
    <div className="nr-outlet">
      <div className="nr-outlet__row">
        <OutletCheck name={name} checked={!hidden} disabled={hideBusy} onChange={onChosen} />
        <button type="button" className="nr-outlet__open" onClick={onOpen}>
          <SourceLogo name={name} kind="news" src={logo} size="row" />
          <span className="nr-outlet__text">
            <span className="nr-outlet__name">{name}</span>
            {/* No unread count: news is never counted (spec 059). */}
            {hidden ? <span className="nr-outlet__meta">Not in your feed</span> : null}
          </span>
        </button>
      </div>
    </div>
  );
}
