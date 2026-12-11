import { useEffect, useRef, type KeyboardEvent } from 'react';
import { filterKey, type Filter, type SourceCount } from '../data/feedApi';

const KIND_LABEL = { outlet: 'Outlet', newsletter: 'Newsletter', bluesky: 'Bluesky' } as const;

export interface SourceFilterProps {
  filter: Filter;
  counts: SourceCount[];
  total: number;
  onChoose: (filter: Filter) => void;
  onClose: () => void;
}

/** "Show in feed": All sources plus each source with its unread count. */
export function SourceFilter({ filter, counts, total, onChoose, onClose }: SourceFilterProps) {
  const current = filterKey(filter);
  const list = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  // The chosen option takes focus, and Escape closes the list wherever focus is.
  useEffect(() => {
    list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') close.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  const options = [
    {
      key: 'all',
      name: 'All sources',
      kind: null,
      unread: total,
      filter: { kind: 'all' } as Filter,
    },
    ...counts
      // Only sources in the reader's feed with items (spec 023 FR-019, spec 034 #55: no hidden
      // ones); the chosen one stays, even if hidden, so the reader sees where they are.
      .filter((c) => c.kind !== 'bluesky' && (c.key === current || (c.total > 0 && !c.hidden)))
      .map((c) => ({
        key: c.key,
        name: c.name,
        kind: c.hidden ? `${KIND_LABEL[c.kind]} · hidden from your feed` : KIND_LABEL[c.kind],
        unread: c.unread,
        filter: c.filter,
      })),
  ];
  const keys = (event: KeyboardEvent<HTMLDivElement>, choose: () => void) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      choose();
    }
  };
  return (
    <>
      <button
        type="button"
        className="nr-backdrop"
        aria-label="Close the source list"
        onClick={onClose}
      />
      <div className="nr-panel nr-panel--top">
        <p className="nr-label" id="nr-filter-label">
          Show in feed
        </p>
        <div role="listbox" aria-labelledby="nr-filter-label" ref={list}>
          {options.map((o) => {
            const selected = o.key === current;
            return (
              <div
                key={o.key}
                role="option"
                aria-selected={selected}
                tabIndex={0}
                className="nr-option"
                onClick={() => onChoose(o.filter)}
                onKeyDown={(e) => keys(e, () => onChoose(o.filter))}
              >
                <span className="nr-option__check" aria-hidden="true">
                  {selected ? '✓' : ''}
                </span>
                <span className="nr-option__name">
                  {o.name}
                  {o.kind ? <span className="nr-option__kind">{o.kind}</span> : null}
                </span>
                <span className={`nr-count${o.unread > 0 ? ' nr-count--some' : ''}`}>
                  {o.unread} unread
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
