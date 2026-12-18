import { SourceLogo, Switch, type SourceLogoKind } from '@news-reader/ui';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { filterKey, type Filter, type SourceCount } from '../data/feedApi';
import { countsUnread, unreadNewslettersLabel } from '../feed/counts';
import { onComputer } from '../native/onComputer';
import { searchText, splitMatch } from '../senders/search';
import './senders.css';
import './sourceFilter.css';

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

/**
 * "Show in feed": a search box (spec 058), All sources plus each source, newsletters with their
 * unread count (spec 059), then "Show hidden items".
 */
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
  const box = useRef<HTMLInputElement>(null);
  const [raw, setRaw] = useState('');
  const text = searchText(raw);
  const close = useRef(onClose);
  close.current = onClose;
  // On a computer the search box takes focus (spec 058 Q1 B); on a phone the chosen option does,
  // so no keyboard covers the list. Escape closes the list wherever focus is.
  useEffect(() => {
    if (onComputer()) box.current?.focus();
    else list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') close.current();
    };
    // A press anywhere else closes the list (spec 077). It is a press, not a click, so the click
    // still reaches its link; the Sources button toggles the list itself and is left out. The
    // dimmed area closes the list from its own click instead (spec 104): closing on the press
    // would remove it before the tap finishes, and the tap would land on the Sources button
    // (opening the list again) or on the item behind it.
    const onPress = (event: Event) => {
      const target = event.target as Element | null;
      if (target?.closest?.('.nr-panel, .nr-backdrop, [data-nr-filter-toggle]')) return;
      close.current();
    };
    // Presses inside the newsletter frame never reach this document, but the window loses focus
    // to the frame.
    const onBlur = () => {
      if (document.activeElement?.tagName === 'IFRAME') close.current();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPress, true);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPress, true);
      window.removeEventListener('blur', onBlur);
    };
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
  const shown = text
    ? options.filter((o) => o.key === 'all' || o.name.toLowerCase().includes(text))
    : options;
  const found = shown.length - 1;
  const clear = () => {
    setRaw('');
    box.current?.focus();
  };
  // Escape with text clears it and keeps the list open (spec 058 Q3 B); empty, it closes.
  const boxKeys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Escape' || raw === '') return;
    event.preventDefault();
    event.stopPropagation();
    setRaw('');
  };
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
        <div className="nr-filter__head">
          <p className="nr-label nr-filter__label" id="nr-filter-label">
            Show in feed
          </p>
          <div role="search" className="nr-senders__search nr-filter__search">
            <svg
              aria-hidden="true"
              className="nr-senders__search-icon"
              viewBox="0 0 24 24"
              width="18"
              height="18"
            >
              <circle cx="10.5" cy="10.5" r="6" />
              <path d="M15 15l5 5" />
            </svg>
            <input
              ref={box}
              type="search"
              className="nr-senders__search-input"
              aria-label="Search sources"
              placeholder="Search sources"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              onKeyDown={boxKeys}
            />
            {raw ? (
              <button
                type="button"
                className="nr-senders__search-clear"
                aria-label="Clear search"
                onClick={clear}
              >
                <svg
                  aria-hidden="true"
                  className="nr-senders__icon"
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                >
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            ) : null}
          </div>
        </div>
        <div role="listbox" aria-labelledby="nr-filter-label" ref={list}>
          {shown.map((o) => {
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
                  <span>{o.key === 'all' ? o.name : <Match value={o.name} text={text} />}</span>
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
        <div role="status" className="nr-filter__status">
          {!text ? null : found > 0 ? (
            `${found} ${found === 1 ? 'source matches' : 'sources match'} “${raw.trim()}”`
          ) : (
            <>
              <span className="nr-filter__none">No sources match “{raw.trim()}”</span>
              <button type="button" className="nr-button" onClick={clear}>
                Clear search
              </button>
            </>
          )}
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

/** A name with the first match of the search strong (as on the senders page, spec 035). */
function Match({ value, text }: { value: string; text: string }) {
  const [before, match, after] = splitMatch(value, text);
  if (match === undefined) return <>{value}</>;
  return (
    <>
      {before}
      <strong>{match}</strong>
      {after}
    </>
  );
}
