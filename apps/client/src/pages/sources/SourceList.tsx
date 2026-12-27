import { Button, ErrorState, MailIcon, PlusIcon, SourceLogo } from '@news-reader/ui';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { filterToSearch } from '../../data/feedApi';
import type { Origin } from '../../nav/origin';
import { ClearIcon, SearchIcon, SENDERS_PATH } from '../Senders';
import '../senders.css';
import { FollowedRow } from './FollowedRow';
import { byLetter, filterRows, searchRows, type SourceFilter, type SourceRow } from './sourceList';

/** Passed on so the back button there returns to Sources (spec 088). */
const FROM_SOURCES: Origin = { from: '/sources', steps: 1 };

const FILTERS: { id: SourceFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'newsletters', label: 'Newsletters' },
  { id: 'outlets', label: 'Outlets' },
  { id: 'unread', label: 'Unread' },
];

export interface SourceListProps {
  /** Followed outlets and approved newsletters, in any order. */
  rows: SourceRow[];
  /** Touch screens swipe a row to stop following; others get the ⋯ menu (spec 084). */
  coarse: boolean;
  /** Senders waiting for a decision. */
  waiting: number;
  /** Set when the reader can decide about senders here (Gmail connected or senders waiting). */
  senders?: {
    state: 'loading' | 'error' | 'ready';
    offline: boolean;
    retry: () => void;
    rejected: number;
    /** Gmail is connected, so a missed newsletter can be searched for (spec 095). */
    connected: boolean;
  };
  /** The followed outlets did not load. */
  outletsFailed: boolean;
  retryOutlets: () => void;
  /** Stop following; newsletters are only offered it when `senders` is set. */
  onStop: (row: SourceRow) => void;
  /** Above the review row, such as the Gmail reconnect notice. */
  notice?: ReactNode;
}

/** A dashed row at the end of the list for something that isn't there. */
function MissingRow({ to, title, hint }: { to: string; title: string; hint: string }) {
  return (
    <Link to={to} state={FROM_SOURCES} className="nr-row nr-linkrow nr-missing">
      <span className="nr-missing__plus" aria-hidden="true">
        +
      </span>
      <span className="nr-missing__text">
        <span className="nr-row__name">{title}</span>
        <span className="nr-missing__sub">{hint}</span>
      </span>
      <span aria-hidden="true">›</span>
    </Link>
  );
}

/**
 * Sources as one list (spec 122): the review row, search and Add, the filters, then every source
 * A to Z. A search groups the results by kind instead.
 */
export function SourceList({
  rows,
  coarse,
  waiting,
  senders,
  outletsFailed,
  retryOutlets,
  onStop,
  notice,
}: SourceListProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SourceFilter>('all');
  const input = useRef<HTMLInputElement>(null);
  const searching = query.trim() !== '';
  const shown = useMemo(() => filterRows(rows, filter), [rows, filter]);
  const found = useMemo(() => searchRows(rows, query), [rows, query]);
  const followsOutlets = rows.some((r) => r.kind === 'news');
  const loading = senders?.state === 'loading';

  const open = (row: SourceRow) =>
    navigate(
      `/feed${filterToSearch({ kind: row.kind === 'news' ? 'source' : 'sender', id: row.id })}`,
      { state: FROM_SOURCES },
    );
  const draw = (row: SourceRow) =>
    row.kind === 'newsletter' && !senders ? (
      <button
        key={row.key}
        type="button"
        className="nr-outlet nr-outlet__open nr-outlet__open--plain"
        onClick={() => open(row)}
      >
        <SourceLogo name={row.name} kind="newsletter" size="row" />
        <span className="nr-outlet__text">
          <span className="nr-outlet__name">{row.name}</span>
        </span>
        {row.unread ? (
          <span className="nr-outlet__count nr-count nr-count--some nr-count--newsletter">
            {row.unread} unread
          </span>
        ) : null}
      </button>
    ) : (
      <FollowedRow
        key={row.key}
        name={row.name}
        kind={row.kind}
        logo={row.logo}
        inactive={false}
        meta={row.note}
        count={row.unread}
        coarse={coarse}
        onOpen={() => open(row)}
        onStop={() => onStop(row)}
      />
    );

  const group = (kind: 'news' | 'newsletter', title: string, list: SourceRow[]) =>
    list.length > 0 ? (
      <section aria-labelledby={`nr-group-${kind}`}>
        <div className="nr-outlets-head">
          <h2 className={`nr-label nr-label--${kind}`} id={`nr-group-${kind}`}>
            {title}
          </h2>
          <span className="nr-outlets-count">{list.length}</span>
        </div>
        {list.map(draw)}
      </section>
    ) : null;

  // Spec 134: each filter shows only its own things. While searching the filters are hidden,
  // so the results cover everything.
  const showsOutlets = filter === 'all' || filter === 'outlets';
  const showsNewsletters = filter === 'all' || filter === 'newsletters';
  // Unread lists newsletters, so whatever stops them arriving or loading belongs there too.
  const affectsNewsletters = searching || filter !== 'outlets';
  const newsletterRows = senders?.state === 'ready' && showsNewsletters;
  const requestOutlet = (name = '') => (
    <MissingRow
      to={`/sources/request${name ? `?name=${encodeURIComponent(name)}` : ''}`}
      title="Missing an outlet?"
      hint="Request a new outlet"
    />
  );

  const clear = () => {
    setQuery('');
    input.current?.focus();
  };

  let body;
  if (searching) {
    body =
      found.newsletters.length + found.outlets.length > 0 ? (
        <>
          {group('newsletter', 'Your newsletters', found.newsletters)}
          {group('news', 'News outlets', found.outlets)}
        </>
      ) : (
        <>
          <div className="nr-outlets-empty">
            <p className="nr-text" role="status">
              No sources match “{query.trim()}”
            </p>
            <Button onClick={clear}>Clear search</Button>
          </div>
          {requestOutlet(query.trim())}
        </>
      );
  } else {
    body = (
      <>
        {byLetter(shown).map(({ letter, rows: list }) => (
          <section key={letter} aria-labelledby={`nr-letter-${letter}`}>
            <h2 className="nr-sources__letter" id={`nr-letter-${letter}`}>
              {letter}
            </h2>
            {list.map(draw)}
          </section>
        ))}
        {filter === 'newsletters' &&
        shown.length === 0 &&
        senders?.state !== 'error' &&
        !loading ? (
          <p className="nr-text nr-review__empty">
            {senders ? 'No newsletters yet. Approve a sender to add one.' : 'No newsletters yet'}
          </p>
        ) : null}
        {filter === 'unread' && shown.length === 0 && !loading ? (
          <p className="nr-text nr-review__empty">No unread newsletters</p>
        ) : null}
        {showsOutlets && !followsOutlets && !outletsFailed ? (
          <div className="nr-outlets-empty">
            <p className="nr-text">You don’t follow any outlets yet</p>
            <button
              type="button"
              className="nr-add-sources nr-add-sources--primary"
              onClick={() => navigate('/sources/discover')}
            >
              <PlusIcon />
              Add new sources
            </button>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <>
      {affectsNewsletters ? notice : null}
      {waiting > 0 && !searching && showsNewsletters ? (
        <Link to={SENDERS_PATH} state={FROM_SOURCES} className="nr-reviewrow">
          <span className="nr-reviewrow__icon" aria-hidden="true">
            <MailIcon />
          </span>
          <span className="nr-reviewrow__text">
            {waiting === 1 ? '1 newsletter to review' : `${waiting} newsletters to review`}
          </span>
          <span className="nr-reviewrow__action">Review</span>
        </Link>
      ) : null}
      <div className="nr-sources__tools">
        <div role="search" className="nr-senders__search">
          <SearchIcon />
          <input
            ref={input}
            type="search"
            className="nr-senders__search-input"
            aria-label="Search sources"
            placeholder="Search sources"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query ? (
            <button
              type="button"
              className="nr-senders__search-clear"
              aria-label="Clear search"
              onClick={clear}
            >
              <ClearIcon />
            </button>
          ) : null}
        </div>
        <button
          type="button"
          className="nr-sources__add"
          aria-label="Add new sources"
          onClick={() => navigate('/sources/discover')}
        >
          <PlusIcon />
          Add
        </button>
      </div>
      {searching ? null : (
        <div role="group" aria-label="Show" className="nr-sources__filters">
          {FILTERS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              className="nr-sources__filter"
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
            >
              {id === 'all' ? `${label} · ${rows.length}` : label}
            </button>
          ))}
        </div>
      )}
      {outletsFailed && (searching || showsOutlets) ? (
        <ErrorState
          tone="inline"
          title="Couldn’t load your sources"
          actions={<Button onClick={retryOutlets}>Try again</Button>}
        />
      ) : null}
      {senders?.state === 'error' && affectsNewsletters ? (
        <ErrorState
          tone="inline"
          title="Couldn’t load your newsletters"
          body={
            senders.offline ? 'You’re offline. Connect to the internet and try again.' : undefined
          }
          actions={<Button onClick={senders.retry}>Try again</Button>}
        />
      ) : null}
      {loading && affectsNewsletters ? (
        <div aria-busy="true" aria-label="Loading newsletters" role="status">
          <div className="nr-skeleton__bar" style={{ width: '60%' }} />
          <div className="nr-skeleton__bar" style={{ width: '85%' }} />
        </div>
      ) : null}
      {body}
      {searching ? null : (
        <div className="nr-sources__after">
          {newsletterRows && senders.connected ? (
            // Spec 095: a sender the app missed can be found in Gmail and added.
            <MissingRow
              to={`${SENDERS_PATH}?find=1`}
              title="Missing a newsletter?"
              hint="Search your Gmail"
            />
          ) : null}
          {showsOutlets ? requestOutlet() : null}
          {newsletterRows && senders.rejected > 0 ? (
            <Link
              to={`${SENDERS_PATH}?group=rejected`}
              state={FROM_SOURCES}
              className="nr-row nr-linkrow nr-review__more"
            >
              <span className="nr-row__name">Rejected senders · {senders.rejected}</span>
              <span aria-hidden="true">›</span>
            </Link>
          ) : newsletterRows && waiting === 0 ? (
            <Link
              to={SENDERS_PATH}
              state={FROM_SOURCES}
              className="nr-row nr-linkrow nr-review__more"
            >
              <span className="nr-row__name">Review newsletters</span>
              <span aria-hidden="true">›</span>
            </Link>
          ) : null}
        </div>
      )}
    </>
  );
}
