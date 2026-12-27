import { ChevronRight } from '@news-reader/ui';
import type { ReactNode } from 'react';
import type { FeedItemView } from '../feed/model';
import type { Group } from './groups';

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
  onTopic: (topic: string) => void;
}

export const lineKey = (id: string): string => `line:${id}`;
const restKey = (topic: string): string => `rest:${topic}`;

/** The keys of a part's rows, in order. */
export const rowKeys = ({ lines, rows, rest, topic }: Group): string[] => [
  ...lines.map((l) => lineKey(l.id)),
  ...rows.map((r) => r.id),
  ...(rest > 0 && topic ? [restKey(topic)] : []),
];

/**
 * The day heading above an item, or null when it stays in the same day. "Today" (day null) is
 * labelled only at the start of a list that follows something else (previous day undefined).
 */
export const dayHeading = (prev: string | null | undefined, day: string | null): string | null =>
  day === prev || (day === null && prev !== undefined) ? null : (day ?? 'Today');

function heading(group: Group, id: string, onTopic: (topic: string) => void): ReactNode {
  const { key, name, topic, lines } = group;
  if (key === 'letters')
    return (
      <h2 className="nr-feed__pinned" id={id}>
        <span>Unread newsletters</span>
        {/* Finished ones wait in the list a while (spec 128), but the number is the unread ones. */}
        <span className="nr-feed__pinned-count">
          {lines.filter((l) => !l.model.read && !l.hidden).length}
        </span>
      </h2>
    );
  return (
    <h2 className="nr-section__head" id={id}>
      {topic ? (
        <button type="button" className="nr-section__open" onClick={() => onTopic(topic)}>
          {name}
          <ChevronRight />
        </button>
      ) : (
        name
      )}
    </h2>
  );
}

/** The main feed's parts, as rows to scroll through or to put on pages (spec 137). */
export function feedParts({ groups, row, line, onTopic }: FeedPartsOptions): FeedPart[] {
  return groups.map((group, index) => {
    const id = `nr-part-${group.key.replace(':', '-')}`;
    const top = group.name === null ? null : heading(group, id, onTopic);
    // Under other parts the first day is always labelled, "Today" included.
    let day: string | null | undefined = index > 0 ? undefined : null;
    const blocks: FeedBlock[] = [
      ...group.lines.map((item) => ({
        key: lineKey(item.id),
        node: <div data-row={lineKey(item.id)}>{line(item)}</div>,
      })),
      ...group.rows.map((item) => {
        const label = group.days ? dayHeading(day, item.day) : null;
        day = item.day;
        const Day = group.name === null ? 'h2' : 'h3';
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
    ];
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
