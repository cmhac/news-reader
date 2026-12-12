import { SourceLogo, Switch, type SourceLogoKind } from '@news-reader/ui';
import type { ReactNode } from 'react';
import type { Account } from '../../data/catalogueApi';
import { needsLook } from './health';

export interface OutletRowProps {
  id: string;
  name: string;
  /** The outlet's Bluesky profile picture (spec 038); initials when null. */
  logo?: string | null;
  hidden: boolean;
  /** Administrators see accounts; null for readers. */
  accounts: Account[] | null;
  expanded: boolean;
  hideBusy: boolean;
  onOpen: () => void;
  onHidden: (hidden: boolean) => void;
  onExpand: () => void;
  /** The account cards, shown when expanded. */
  children?: ReactNode;
}

/** The unread count's class: bold in the source's type colour when there is something unread. */
export const countClass = (unread: number, kind: SourceLogoKind) =>
  unread > 0 ? `nr-count nr-count--some nr-count--${kind}` : 'nr-count';

/** An outlet on Sources (no unread count, spec 059): open its feed, show or hide it, and (administrators) its accounts. */
export function OutletRow({
  id,
  name,
  logo,
  hidden,
  accounts,
  expanded,
  hideBusy,
  onOpen,
  onHidden,
  onExpand,
  children,
}: OutletRowProps) {
  const notes: string[] = [];
  if (accounts?.some(needsLook)) notes.push('Needs a look');
  if (accounts && accounts.length > 0 && accounts.every((a) => !a.active)) notes.push('Paused');
  if (hidden) notes.push('Hidden from your feed');
  const panel = `nr-outlet-${id}`;
  return (
    <div className={`nr-outlet${expanded ? ' nr-outlet--open' : ''}`}>
      <div className="nr-outlet__row">
        <button type="button" className="nr-outlet__open" onClick={onOpen}>
          <SourceLogo name={name} kind="news" src={logo} size="row" />
          <span className="nr-outlet__text">
            <span className="nr-outlet__name">{name}</span>
            {/* No unread count: news is never counted (spec 059). */}
            {notes.length > 0 ? (
              <span className="nr-outlet__meta">
                {notes.map((n) => (
                  <span key={n} className={n === 'Needs a look' ? 'nr-outlet__flag' : undefined}>
                    {n}
                  </span>
                ))}
              </span>
            ) : null}
          </span>
        </button>
        <Switch
          label={`Show ${name} in your feed`}
          checked={!hidden}
          disabled={hideBusy}
          onChange={(show) => onHidden(!show)}
        />
        {accounts ? (
          <button
            type="button"
            className="nr-outlet__expand"
            aria-expanded={expanded}
            aria-controls={panel}
            aria-label={`Accounts for ${name}`}
            onClick={onExpand}
          >
            <svg
              className="nr-outlet__chevron"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M5 9l7 7 7-7" />
            </svg>
          </button>
        ) : null}
      </div>
      {accounts && expanded ? (
        <div className="nr-outlet__accounts" id={panel}>
          {accounts.length === 0 ? (
            <p className="nr-text">No accounts. Its earlier items stay in the feed.</p>
          ) : (
            children
          )}
        </div>
      ) : null}
    </div>
  );
}
