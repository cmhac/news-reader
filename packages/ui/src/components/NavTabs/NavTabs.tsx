import { FeedIcon, SettingsIcon, SourcesIcon } from '../icons';
import { PLACES, type Place } from '../navItems';
import './NavTabs.css';

const ICONS = { feed: FeedIcon, sources: SourcesIcon, settings: SettingsIcon };

export interface NavTabsProps {
  active: Place;
  onChange: (place: Place) => void;
  /** Accessible name of the landmark. Only change it when two navigations share a page. */
  label?: string;
}

/** Bottom tabs, used at phone width. */
export function NavTabs({ active, onChange, label = 'Main' }: NavTabsProps) {
  return (
    <nav aria-label={label} className="nr-tabs">
      {PLACES.map(({ id, label }) => {
        const Icon = ICONS[id];
        return (
          <button
            key={id}
            type="button"
            className="nr-tabs__tab"
            aria-current={active === id ? 'page' : undefined}
            onClick={() => onChange(id)}
          >
            <Icon />
            {label}
          </button>
        );
      })}
    </nav>
  );
}
