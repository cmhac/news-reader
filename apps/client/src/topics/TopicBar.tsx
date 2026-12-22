import { ChevronLeft } from '@news-reader/ui';
import { useEffect, useRef } from 'react';
import type { TopicBarState } from './useTopicBar';
import './topics.css';

export interface TopicBarProps {
  bar: TopicBarState;
  selected: string | null;
  onPick: (topic: string | null) => void;
  /** Where it sits: above the phone tabs, under the header on computers, above E-reader pages. */
  place: 'bottom' | 'top' | 'pages';
}

/**
 * The topic bar (spec 113 US1): All, then the topics in the reader's feed, most items first (counts are
 * not shown, Chris, Dec 22). Picking one
 * narrows the feed in place; the bar then lists narrower topics with a back arrow.
 */
export function TopicBar({ bar, selected, onPick, place }: TopicBarProps) {
  const row = useRef<HTMLDivElement>(null);
  // The selected tab scrolls into view, in the bar only (never the page).
  useEffect(() => {
    const el = row.current;
    const tab = el?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!el || !tab) return;
    const left = tab.offsetLeft - el.offsetLeft;
    if (left < el.scrollLeft || left + tab.offsetWidth > el.scrollLeft + el.clientWidth)
      el.scrollLeft = Math.max(0, left - 16);
  }, [selected, bar.level, bar.tabs]);

  if (bar.level === null && bar.tabs.length === 0) return null;
  const allLabel = bar.level ? `All ${bar.name(bar.level)}` : 'All';
  const allCode = bar.level;
  return (
    <nav className={`nr-topicbar nr-topicbar--${place}`} aria-label="Topics">
      {bar.level !== null ? (
        <button
          type="button"
          className="nr-topicbar__back"
          aria-label="All topics"
          onClick={() => onPick(bar.back)}
        >
          <ChevronLeft />
        </button>
      ) : null}
      <div className="nr-topicbar__tabs" role="tablist" aria-label="Topics in your feed" ref={row}>
        <button
          type="button"
          role="tab"
          className="nr-topicbar__tab"
          aria-selected={selected === allCode}
          onClick={() => onPick(allCode)}
        >
          {allLabel}
        </button>
        {bar.tabs.map((tab) => (
          <button
            key={tab.code}
            type="button"
            role="tab"
            className="nr-topicbar__tab"
            aria-selected={selected === tab.code}
            onClick={() => onPick(tab.code)}
          >
            {tab.name}
          </button>
        ))}
      </div>
    </nav>
  );
}
