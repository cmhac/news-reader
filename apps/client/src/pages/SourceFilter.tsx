import { SourceLogo, Switch, type SourceLogoKind } from '@news-reader/ui';
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { filterKey, type Filter, type SourceCount } from '../data/feedApi';
import { countsUnread, unreadNewslettersLabel } from '../feed/counts';

const KIND_LABEL = { outlet: 'Outlet', newsletter: 'Newsletter', bluesky: 'Bluesky' } as const;
const LOGO_KIND = { outlet: 'news', newsletter: 'newsletter', bluesky: 'bluesky' } as const;
/** Newsletters first, then outlets, as on Sources (spec 038 research R8). */
const ORDER = { newsletter: 0, outlet: 1, bluesky: 2 } as const;

interface Option {
  key: string;
  name: string;
  kind: string | null;
  /** The count shown beside the name (spec 059: newsletters only), or null for none. */
  unread: number | null;
  /** How the count reads: "unread" on a newsletter, "unread newsletters" on All sources. */
  all: boolean;
  filter: Filter;
  logo: { kind: SourceLogoKind; src: string | null } | null;
}

export interface SourceFilterProps {
  filter: Filter;
  counts: SourceCount[];
  /** Unread newsletters across the feed (spec 059: never stories). */
  total: number;
  onChoose: (filter: Filter) => void;
  onClose: () => void;
  /** "Show hidden items" (spec 043): off by default, not remembered. */
  showHidden: boolean;
  onShowHidden: (on: boolean) => void;
}

/** "Show in feed": All sources plus each source, newsletters with their unread count (spec 059), then "Show hidden items". */
export function SourceFilter({
  filter,
  counts,
  total,
  onChoose,
  onClose,
  showHidden,
  onShowHidden,
}: SourceFilterProps) {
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
  const options: Option[] = [
    {
      key: 'all',
      name: 'All sources',
      kind: null,
      unread: total > 0 ? total : null,
      all: true,
      filter: { kind: 'all' },
      logo: null,
    },
    ...counts
      // Only sources in the reader's feed with items (spec 023 FR-019, spec 034 #55: no hidden
      // ones); the chosen one stays, even if hidden, so the reader sees where they are.
      .filter((c) => c.kind !== 'bluesky' && (c.key === current || (c.total > 0 && !c.hidden)))
      .sort((a, b) => ORDER[a.kind] - ORDER[b.kind] || a.name.localeCompare(b.name))
      .map((c) => ({
        key: c.key,
        name: c.name,
        kind: c.hidden ? `${KIND_LABEL[c.kind]} · hidden from your feed` : KIND_LABEL[c.kind],
        unread: countsUnread(c.kind) ? c.unread : null,
        all: false,
        filter: c.filter,
        logo: { kind: LOGO_KIND[c.kind], src: c.avatar },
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
                {o.logo ? (
                  <SourceLogo name={o.name} kind={o.logo.kind} src={o.logo.src} size="list" />
                ) : null}
                <span className="nr-option__name">
                  {o.name}
                  {o.kind ? <span className="nr-option__kind">{o.kind}</span> : null}
                </span>
                {o.unread === null ? null : (
                  <span
                    className={`nr-count${o.unread > 0 ? ' nr-count--some' : ''}${o.unread > 0 && o.logo ? ` nr-count--${o.logo.kind}` : ''}`}
                  >
                    {o.all ? unreadNewslettersLabel(o.unread) : `${o.unread} unread`}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        <div className="nr-filter__hidden">
          <span className="nr-filter__hidden-text" aria-hidden="true">
            <span className="nr-filter__hidden-name">Show hidden items</span>
            <span className="nr-option__kind">Turns off again next time you open the app</span>
          </span>
          <Switch label="Show hidden items" checked={showHidden} onChange={onShowHidden} />
        </div>
      </div>
    </>
  );
}
