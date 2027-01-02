import { Button, EmptyState, ErrorState } from '@news-reader/ui';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type TouchEvent,
} from 'react';
import type { FeedApi } from '../data/feedApi';
import { PageBar } from '../ereader/PageBar';
import { turnFromKey, turnFromSwipe, turnFromTap, type Turn } from '../ereader/turnGestures';
import { BLOCK_ATTR, useFeedPager } from '../ereader/useFeedPager';
import { toView, type FeedItemView } from '../feed/model';
import type { Feed } from '../feed/useFeed';
import { BackButton } from '../nav/BackButton';
import { FeedSkeleton } from '../pages/FeedStates';
import { useKeepRow } from '../pages/useKeepRow';
import { TitleSkeleton } from '../shell/TitleSkeleton';
import { articleCount, TrendBadge } from './TrendCard';
import './trends.css';

export interface TrendListProps {
  id: string;
  api: FeedApi;
  /** Keeps the articles, so every action on them works as in the feed. */
  feed: Pick<Feed, 'hold' | 'find'>;
  /** The name on the card it was opened from. */
  name?: string;
  row: (item: FeedItemView) => ReactNode;
  wide: boolean;
  paged: boolean;
  showHidden: boolean;
  onBack: () => void;
  /** Notices, menus and popups, when the feed's own list isn't on screen. */
  notices: ReactNode;
  children?: ReactNode;
}

interface Listed {
  id: string;
  name: string;
  items: string[];
}

/** Every article of one trend as normal cards, outlets the reader follows first (spec 141 FR-015). */
export function TrendList({
  id,
  api,
  feed,
  name,
  row,
  wide,
  paged,
  showHidden,
  onBack,
  notices,
  children,
}: TrendListProps) {
  const [listed, setListed] = useState<Listed | 'missing' | 'error' | null>(null);
  const [attempt, setAttempt] = useState(0);
  const again = async () => setAttempt((n) => n + 1);
  const scroller = useRef<HTMLDivElement>(null);
  useKeepRow(scroller, !paged);
  const { hold } = feed;
  useEffect(() => {
    let live = true;
    setListed(null);
    api.trend(id).then(
      (trend) => {
        if (!live) return;
        if (!trend) return setListed('missing');
        hold(trend.entries);
        setListed({ id, name: trend.name, items: trend.entries.map((e) => e.id) });
      },
      () => live && setListed('error'),
    );
    return () => {
      live = false;
    };
  }, [api, id, attempt, hold]);

  const ready = listed !== null && typeof listed === 'object' ? listed : null;
  const entries = (ready?.items ?? []).flatMap((item) => {
    const entry = feed.find(item);
    return entry && (showHidden || !entry.item_hidden) ? [entry] : [];
  });
  const mixed = entries.some((e) => e.hidden) && entries.some((e) => !e.hidden);
  const keys = entries.map((e) => e.id);
  const shape = keys.join(' ');
  const pager = useFeedPager({
    keys: useMemo(() => (paged ? keys : []), [paged, shape]),
    enabled: paged,
    container: scroller,
    resetKey: id,
    hasMore: false,
    loadMore: again,
  });
  const turn = (to: Turn) => (to === 'next' ? pager.next() : pager.prev());

  // E-reader: keys turn these pages. Beside the feed only from inside, where the feed's don't.
  useEffect(() => {
    if (!paged) return;
    const onKey = (event: KeyboardEvent) => {
      const to = turnFromKey(event.key);
      const target = event.target as Element | null;
      if (!to || event.altKey || event.ctrlKey || event.metaKey) return;
      if (target?.closest?.('[role="dialog"], [role="menu"]')) return;
      if (wide && !target?.closest?.('.nr-trendlist')) return;
      event.preventDefault();
      turn(to);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // The same edge taps and swipes as in the feed (spec 087).
  const onEdgeTap = (event: MouseEvent) => {
    const target = event.target as Element;
    const onRows = target === scroller.current || target.closest(`[${BLOCK_ATTR}]`);
    if (!paged || !onRows || target.closest('.nr-feed-item__more')) return;
    const box = (scroller.current as HTMLDivElement).getBoundingClientRect();
    const to = turnFromTap(event.clientX, { left: box.left, width: box.width }, event.detail);
    if (!to) return;
    event.preventDefault();
    event.stopPropagation();
    turn(to);
  };
  const from = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (event: TouchEvent) => {
    const touch = event.touches[0] as Touch;
    from.current = { x: touch.clientX, y: touch.clientY };
  };
  const onTouchEnd = (event: TouchEvent) => {
    const start = from.current;
    const touch = event.changedTouches[0];
    from.current = null;
    if (!paged || !start || !touch) return;
    const to = turnFromSwipe(touch.clientX - start.x, touch.clientY - start.y);
    if (to) turn(to);
  };

  const now = new Date();
  // Beside the feed the title is one level under the feed's own.
  const Title = wide ? 'h2' : 'h1';
  const Heading = wide ? 'h3' : 'h2';
  const block = (entry: (typeof entries)[number], index: number) => {
    const starts = mixed && (index === 0 || entries[index - 1]?.hidden !== entry.hidden);
    return (
      <div key={entry.id} data-row={entry.id} {...{ [BLOCK_ATTR]: entry.id }}>
        {starts ? (
          <Heading className="nr-feed__day">
            {entry.hidden ? 'Other outlets' : 'Outlets you follow'}
          </Heading>
        ) : null}
        {row(toView(entry, now))}
      </div>
    );
  };
  let body: ReactNode;
  if (listed === null) body = <FeedSkeleton />;
  else if (listed === 'error')
    body = (
      <ErrorState
        title="Couldn’t load the articles"
        actions={
          <Button variant="primary" onClick={() => void again()}>
            Try again
          </Button>
        }
      />
    );
  else if (entries.length === 0) body = <EmptyState title="No articles" />;
  else
    body = entries.flatMap((e, i) =>
      pager.visible && !pager.visible.includes(e.id) ? [] : [block(e, i)],
    );

  const title = ready?.name ?? name;
  return (
    <section
      className="nr-feed__list nr-trendlist"
      aria-label={title ? `All articles on ${title}` : 'Trending on Bluesky'}
    >
      <header className="nr-feed__header">
        <div className="nr-feed__row">
          <div className="nr-feed__titlegroup">
            <BackButton label="Back to Feed" onClick={onBack} />
            <Title className="nr-feed__title">
              {title ?? (listed === null ? <TitleSkeleton /> : 'Trending on Bluesky')}
            </Title>
          </div>
        </div>
        <div className="nr-feed__meta nr-trendlist__meta">
          <TrendBadge />
          {entries.length > 0 ? <span>{articleCount(entries.length)}</span> : null}
        </div>
      </header>
      <div
        className={`nr-feed__scroll${paged ? ' nr-feed__scroll--paged' : ''}`}
        ref={scroller}
        onClickCapture={onEdgeTap}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {notices}
        {body}
      </div>
      {paged && keys.length > 0 ? (
        <PageBar
          label="Trend pages"
          prev="Previous"
          next="Next"
          page={`Page ${pager.page}`}
          prevDisabled={!pager.canPrev}
          nextDisabled={!pager.canNext}
          onPrev={() => turn('prev')}
          onNext={() => turn('next')}
        />
      ) : null}
      {children}
    </section>
  );
}
