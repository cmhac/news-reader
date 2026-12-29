import { ChevronRight, MailIcon, NewsIcon } from '@news-reader/ui';
import type { ReactNode } from 'react';
import type { FeedItemView } from '../feed/model';
import type { Group, TrendView } from './groups';

/** What the reader can move past as one: a row, with the heading above it when it is the first. */
export interface FeedBlock {
  key: string;
  node: ReactNode;
}

export interface FeedPart {
  key: string;
  /** The id of its heading; null for a list without one. */
  headingId: string | null;
  blocks: FeedBlock[];
}

export interface FeedPartsOptions {
  groups: readonly Group[];
  row: (item: FeedItemView) => ReactNode;
  line: (item: FeedItemView) => ReactNode;
  /** A trend card (spec 141). */
  trend: (card: TrendView) => ReactNode;
  onTopic: (topic: string) => void;
  /** Opens all newsletters (spec 139 FR-009). */
  onLetters: () => void;
}

export const lineKey = (id: string): string => `line:${id}`;
export const trendKey = (id: string): string => `trend:${id}`;
const restKey = (topic: string): string => `rest:${topic}`;
const ALL_KEY = 'all-letters';

/** Puts the group's trend card among its rows. */
function withTrend<T>(rows: T[], trend: Group['trend'], card: (view: TrendView) => T): T[] {
  if (!trend) return rows;
  return [...rows.slice(0, trend.after), card(trend), ...rows.slice(trend.after)];
}

/** The keys of a part's rows, in order. */
export const rowKeys = ({ lines, rows, all, rest, topic, trend }: Group): string[] => [
  ...withTrend(
    rows.map((r) => r.id),
    trend,
    (t) => trendKey(t.id),
  ),
  ...lines.map((l) => lineKey(l.id)),
  ...(all ? [ALL_KEY] : []),
  ...(rest > 0 && topic ? [restKey(topic)] : []),
];

/**
 * The day heading above an item, or null when it stays in the same day. "Today" (day null) is
 * labelled only at the start of a list that follows something else (previous day undefined).
 */
export const dayHeading = (prev: string | null | undefined, day: string | null): string | null =>
  day === prev || (day === null && prev !== undefined) ? null : (day ?? 'Today');

/** The large heading that starts the newsletters or the articles (spec 139 FR-002). */
function partHeading({ part, note }: Group, id: string): ReactNode {
  const letters = part === 'letters';
  return (
    <h2 className="nr-part" data-kind={part} id={id}>
      {letters ? <MailIcon /> : <NewsIcon />}
      <span className="nr-part__name">{letters ? 'Newsletters' : 'Articles'}</span>
      {/* The space is for screen readers: the layout sets the two apart. */}
      {note ? (
        <>
          {' '}
          <span className="nr-part__note">{note}</span>
        </>
      ) : null}
    </h2>
  );
}

function sectionHeading(
  { name, topic }: Group,
  id: string,
  Level: 'h2' | 'h3',
  onTopic: (topic: string) => void,
): ReactNode {
  return (
    <Level className="nr-section__head" id={id}>
      {topic ? (
        <button type="button" className="nr-section__open" onClick={() => onTopic(topic)}>
          {name}
          <ChevronRight />
        </button>
      ) : (
        name
      )}
    </Level>
  );
}

/** The feed's parts, as rows to scroll through or to put on pages (spec 137). */
export function feedParts({
  groups,
  row,
  line,
  trend,
  onTopic,
  onLetters,
}: FeedPartsOptions): FeedPart[] {
  // Sections are one level down when the newsletters and the articles have headings (FR-003).
  const headed = groups.some((g) => g.part !== null);
  return groups.map((group, index) => {
    const id = `nr-part-${group.key.replace(':', '-')}`;
    const named = group.name !== null && group.key !== 'letters';
    const top =
      group.part || named ? (
        <>
          {group.part ? partHeading(group, named ? `${id}-part` : id) : null}
          {named ? sectionHeading(group, id, headed ? 'h3' : 'h2', onTopic) : null}
        </>
      ) : null;
    const Day = headed ? (named ? 'h4' : 'h3') : named ? 'h3' : 'h2';
    // Under other parts the first day is always labelled, "Today" included.
    let day: string | null | undefined = index > 0 ? undefined : null;
    const blocks: FeedBlock[] = [
      ...withTrend<FeedBlock>(
        group.rows.map((item) => {
          const label = group.days ? dayHeading(day, item.day) : null;
          day = item.day;
          return {
            key: item.id,
            node: (
              <div data-row={item.id}>
                {label !== null ? <Day className="nr-feed__day">{label}</Day> : null}
                {row(item)}
              </div>
            ),
          };
        }),
        group.trend,
        (card) => ({
          key: trendKey(card.id),
          node: <div data-row={trendKey(card.id)}>{trend(card)}</div>,
        }),
      ),
      ...group.lines.map((item, i) => ({
        key: lineKey(item.id),
        node: (
          <div data-row={lineKey(item.id)}>
            {i === 0 ? <h3 className="nr-earlier">Earlier</h3> : null}
            {line(item)}
          </div>
        ),
      })),
    ];
    if (group.all)
      blocks.push({
        key: ALL_KEY,
        node: (
          <button
            type="button"
            className="nr-section__rest nr-section__rest--letters"
            onClick={onLetters}
          >
            All newsletters
            <ChevronRight />
          </button>
        ),
      });
    if (group.rest > 0 && group.topic) {
      const { topic } = group;
      blocks.push({
        key: restKey(topic),
        node: (
          <button type="button" className="nr-section__rest" onClick={() => onTopic(topic)}>
            {group.rest} more in {group.name}
            <ChevronRight />
          </button>
        ),
      });
    }
    return {
      key: group.key,
      headingId: top ? id : null,
      // Every row has the same wrapper, so the one that becomes first isn't drawn again.
      blocks: blocks.map((block, i) => ({
        key: block.key,
        node: (
          <div
            className={
              i > 0 ? undefined : `nr-section__first${index === 0 ? ' nr-section__first--top' : ''}`
            }
          >
            {i === 0 ? top : null}
            {block.node}
          </div>
        ),
      })),
    };
  });
}
