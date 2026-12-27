import { RisingIcon } from '@news-reader/ui';
import { useEffect, useRef } from 'react';
import './topics.css';

/** A tab for one part of the main feed. */
export interface TopicBarTab {
  key: string;
  name: string;
  /** Busier than usual: shown with the rising arrow. */
  busy: boolean;
}

export interface TopicBarProps {
  tabs: readonly TopicBarTab[];
  /** The part being read. */
  current: string | null;
  onPick: (key: string) => void;
  onEdit: () => void;
  /** Where it sits: above the phone tabs, under the header on computers, above E-reader pages. */
  place: 'bottom' | 'top' | 'pages';
}

/**
 * The topic bar (specs 113, 121, 137): one tab for each part of the main feed, in the same order,
 * then Edit topics. It marks the part being read, and picking one moves to it.
 */
export function TopicBar({ tabs, current, onPick, onEdit, place }: TopicBarProps) {
  const row = useRef<HTMLDivElement>(null);
  // The marked tab scrolls into view, in the bar only (never the page).
  useEffect(() => {
    const el = row.current;
    const tab = el?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!el || !tab) return;
    const left = tab.offsetLeft - el.offsetLeft;
    if (left < el.scrollLeft || left + tab.offsetWidth > el.scrollLeft + el.clientWidth)
      el.scrollLeft = Math.max(0, left - 16);
  }, [current, tabs]);

  return (
    <nav className={`nr-topicbar nr-topicbar--${place}`} aria-label="Topics">
      <div className="nr-topicbar__row" ref={row}>
        {tabs.map(({ key, name, busy }) => (
          <button
            key={key}
            type="button"
            className={`nr-topicbar__tab${busy ? ' nr-topicbar__tab--busy' : ''}`}
            aria-current={key === current ? 'true' : undefined}
            aria-label={busy ? `${name}, busier than usual` : undefined}
            onClick={() => onPick(key)}
          >
            {busy ? <RisingIcon /> : null}
            {name}
          </button>
        ))}
        {/* Looks and scrolls like the last tab, but opens a sheet. */}
        <button
          type="button"
          className="nr-topicbar__tab nr-topicbar__edit"
          aria-haspopup="dialog"
          onClick={onEdit}
        >
          Edit topics
        </button>
      </div>
    </nav>
  );
}
