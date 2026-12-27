import type { CSSProperties } from 'react';
import { FeedIcon, SavedIcon, SettingsIcon, SourcesIcon } from '../icons';
import '../shared.css';
import { CountBadge, badgeText } from '../CountBadge/CountBadge';
import { PLACES, type Place } from '../navItems';
import './NavTabs.css';

const ICONS = {
  feed: FeedIcon,
  sources: SourcesIcon,
  saved: SavedIcon,
  settings: SettingsIcon,
};

const defaultBadgeLabel = (_place: Place, count: number) => `${badgeText(count)} new`;

export interface NavTabsProps {
  active: Place;
  onChange: (place: Place) => void;
  /** Accessible name of the landmark. Only change it when two navigations share a page. */
  label?: string;
  /** A count shown on a place, such as senders waiting on Settings. */
  badges?: Partial<Record<Place, number>>;
  /** The words the count adds to the place's accessible name. */
  badgeLabel?: (place: Place, count: number) => string;
}

/** Bottom tabs, used at phone width. */
export function NavTabs({
  active,
  onChange,
  label = 'Main',
  badges = {},
  badgeLabel = defaultBadgeLabel,
}: NavTabsProps) {
  return (
    <nav
      aria-label={label}
      className="nr-tabs"
      style={{ '--nr-tab-count': PLACES.length } as CSSProperties}
    >
      {PLACES.map(({ id, label }) => {
        const Icon = ICONS[id];
        const count = badges[id] ?? 0;
        const named = badgeText(count) === null ? null : badgeLabel(id, count);
        return (
          <button
            key={id}
            type="button"
            className="nr-tabs__tab"
            aria-current={active === id ? 'page' : undefined}
            onClick={() => onChange(id)}
          >
            <span className="nr-tabs__icon">
              <Icon />
              <CountBadge count={count} />
            </span>
            {label}
            {named ? (
              <>
                {' '}
                <span className="nr-sr-only">{named}</span>
              </>
            ) : null}
          </button>
        );
      })}
    </nav>
  );
}
