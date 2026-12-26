import { RisingIcon } from '@news-reader/ui';
import { useEffect, useRef } from 'react';
import type { TopicBarState } from './useTopicBar';
import './topics.css';

export interface TopicBarProps {
  bar: TopicBarState;
  selected: string | null;
  onPick: (topic: string | null) => void;
  onEdit: () => void;
  /** Where it sits: above the phone tabs, under the header on computers, above E-reader pages. */
  place: 'bottom' | 'top' | 'pages';
}

/**
 * The topic bar (spec 113 US1): All, the topics the reader follows, up to three busier than usual,
 * the common ones, main topics, then Edit topics (spec 121). Counts are not shown (Chris, Dec 22).
 * Picking one narrows the feed in place; the tabs stay the same (spec 119).
 */
export function TopicBar({ bar, selected, onPick, onEdit, place }: TopicBarProps) {
  const row = useRef<HTMLDivElement>(null);
  // The selected tab scrolls into view, in the bar only (never the page).
  useEffect(() => {
    const el = row.current;
    const tab = el?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!el || !tab) return;
    const left = tab.offsetLeft - el.offsetLeft;
    if (left < el.scrollLeft || left + tab.offsetWidth > el.scrollLeft + el.clientWidth)
      el.scrollLeft = Math.max(0, left - 16);
  }, [selected, bar.active, bar.tabs]);

  return (
    <nav className={`nr-topicbar nr-topicbar--${place}`} aria-label="Topics">
      <div className="nr-topicbar__row" ref={row}>
        <div className="nr-topicbar__tabs" role="tablist" aria-label="Topics in your feed">
          <button
            type="button"
            role="tab"
            className="nr-topicbar__tab"
            aria-selected={selected === null}
            onClick={() => onPick(null)}
          >
            All
          </button>
          {bar.tabs.map(({ topic, busy }) => (
            <button
              key={topic}
              type="button"
              role="tab"
              className={`nr-topicbar__tab${busy ? ' nr-topicbar__tab--busy' : ''}`}
              aria-selected={bar.active === topic}
              aria-label={busy ? `${bar.name(topic)}, busier than usual` : undefined}
              onClick={() => onPick(topic)}
            >
              {busy ? <RisingIcon /> : null}
              {bar.name(topic)}
            </button>
          ))}
        </div>
        {/* Looks and scrolls like the last tab, but opens a sheet, so it is a button. */}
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
