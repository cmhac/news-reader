import type { ReactNode } from 'react';
import { PLACES, type Place } from '../navItems';
import './NavSidebar.css';

export interface NavSidebarProps {
  active: Place;
  onChange: (place: Place) => void;
  /** Accessible name of the landmark. Only change it when two navigations share a page. */
  label?: string;
  /** Below the places, usually the source filter. */
  children?: ReactNode;
}

/** Left sidebar, used at desktop width. */
export function NavSidebar({ active, onChange, label = 'Main', children }: NavSidebarProps) {
  return (
    <nav aria-label={label} className="nr-sidebar">
      <div className="nr-sidebar__name">News reader</div>
      {PLACES.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          className="nr-sidebar__item"
          aria-current={active === id ? 'page' : undefined}
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
      {children ? <div className="nr-sidebar__extra">{children}</div> : null}
    </nav>
  );
}
