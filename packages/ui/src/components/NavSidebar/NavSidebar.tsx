import type { ReactNode } from 'react';
import { AdminIcon, FeedIcon, SavedIcon, SettingsIcon, SourcesIcon } from '../icons';
import '../shared.css';
import { CountBadge, badgeText } from '../CountBadge/CountBadge';
import { placesFor, type Place } from '../navItems';
import './NavSidebar.css';

const ICONS = {
  feed: FeedIcon,
  sources: SourcesIcon,
  saved: SavedIcon,
  settings: SettingsIcon,
  admin: AdminIcon,
};

const defaultBadgeLabel = (_place: Place, count: number) => `${badgeText(count)} new`;

export interface NavSidebarProps {
  active: Place;
  onChange: (place: Place) => void;
  /** Accessible name of the landmark. Only change it when two navigations share a page. */
  label?: string;
  /** A count shown on a place, such as senders waiting on Settings. */
  badges?: Partial<Record<Place, number>>;
  /** The words the count adds to the place's accessible name. */
  badgeLabel?: (place: Place, count: number) => string;
  /** Adds the Admin place, for administrators only (spec 078). */
  admin?: boolean;
  /** Below the places, usually the source filter. */
  children?: ReactNode;
}

/** Left sidebar, used at desktop width. */
export function NavSidebar({
  active,
  onChange,
  label = 'Main',
  badges = {},
  badgeLabel = defaultBadgeLabel,
  admin = false,
  children,
}: NavSidebarProps) {
  return (
    <nav aria-label={label} className="nr-sidebar">
      <div className="nr-sidebar__name">News reader</div>
      {placesFor(admin).map(({ id, label }) => {
        const Icon = ICONS[id];
        const count = badges[id] ?? 0;
        const named = badgeText(count) === null ? null : badgeLabel(id, count);
        return (
          <button
            key={id}
            type="button"
            className="nr-sidebar__item"
            aria-current={active === id ? 'page' : undefined}
            onClick={() => onChange(id)}
          >
            <Icon />
            {label}
            <CountBadge count={count} />
            {named ? (
              <>
                {' '}
                <span className="nr-sr-only">{named}</span>
              </>
            ) : null}
          </button>
        );
      })}
      {children ? <div className="nr-sidebar__extra">{children}</div> : null}
    </nav>
  );
}
