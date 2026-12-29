import { ChevronRight, RisingIcon } from '@news-reader/ui';
import { Fragment, type ReactNode } from 'react';
import type { FeedItemView } from '../feed/model';
import type { TrendView } from '../sections/groups';
import './trends.css';

export const TrendBadge = () => (
  <span className="nr-trend__badge">
    <RisingIcon />
    Trending on Bluesky
  </span>
);

export const articleCount = (n: number): string => `${n} ${n === 1 ? 'article' : 'articles'}`;

export interface TrendCardProps {
  trend: TrendView;
  row: (item: FeedItemView) => ReactNode;
  /** Opens every article of the trend. */
  onOpen: () => void;
}

/** One trend in the feed: its name and up to 3 articles in a box (spec 141 FR-011). */
export function TrendCard({ trend, row, onOpen }: TrendCardProps) {
  const { name, rows, count } = trend;
  return (
    <section className="nr-trend" aria-label={name}>
      <button type="button" className="nr-trend__head" onClick={onOpen}>
        <TrendBadge />
        {/* The space is for screen readers: the layout sets the two apart. */}{' '}
        <span className="nr-trend__name">
          <span>{name}</span>
          <ChevronRight />
        </span>
      </button>
      {rows.map((item) => (
        <Fragment key={item.id}>{row(item)}</Fragment>
      ))}
      {count > rows.length ? (
        <button type="button" className="nr-section__rest" onClick={onOpen}>
          All {articleCount(count)}
          <ChevronRight />
        </button>
      ) : null}
    </section>
  );
}
