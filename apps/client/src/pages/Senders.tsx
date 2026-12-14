import { Button, EmptyState, ErrorState } from '@news-reader/ui';
import { useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import type { ConnectionState } from '../auth/useConnection';
import type { NewsletterApi, Sender } from '../data/sendersApi';
import { Confirm } from '../senders/Confirm';
import { firstSeenLabel, senderName } from '../senders/labels';
import { useSenderPreviews } from '../senders/SenderPreviews';
import { useSenderSettings } from '../senders/SenderSettings';
import { filterGroups, searchText, splitMatch } from '../senders/search';
import { useSenders, type Group, type Senders as SendersState } from '../senders/useSenders';
import { useWaiting } from '../senders/useWaitingCount';
import { AFTER_SIGN_IN, useApp } from '../shell/AppContext';
import { useWide } from '../shell/useWide';
import './senders.css';

const GROUPS: { id: Group; label: string }[] = [
  { id: 'waiting', label: 'Waiting' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
];

const groupOf = (value: string | null): Group =>
  value === 'approved' || value === 'rejected' ? value : 'waiting';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const GROUP_NAME: Record<Group, string> = {
  waiting: 'Waiting',
  approved: 'Approved',
  rejected: 'Rejected',
};

/** The search as the panels use it: the typed text, its normalised form and the groups' matches. */
interface Search {
  raw: string;
  text: string;
  counts: Record<Group, number>;
  show: (group: Group) => void;
  clear: () => void;
}

type Asking =
  { kind: 'all'; count: number } | { kind: 'approved'; sender: Sender; count: number | null };

/** Where the senders screen lives (moved from Settings to Sources, Dec 10). */
export const SENDERS_PATH = '/sources/senders';

/** The old address from before the move keeps working, group included. */
export function OldSendersAddress() {
  const { search } = useLocation();
  return <Navigate to={`${SENDERS_PATH}${search}`} replace />;
}

/** Newsletter senders: decide about waiting senders and change past decisions. */
export function Senders() {
  const app = useApp();
  if (app.kind !== 'ready') return null;
  return <SendersScreen api={app.senders} reader={app.reader} />;
}

function SendersScreen({ api, reader }: { api: NewsletterApi; reader: ConnectionState }) {
  const wide = useWide();
  const waiting = useWaiting();
  const senders = useSenders(api, { onWaitingChange: waiting.set });
  const [params, setParams] = useSearchParams();
  const group = groupOf(params.get('group'));
  const raw = params.get('q') ?? '';
  const text = searchText(raw);
  const [asking, setAsking] = useState<Asking | null>(null);
  const { connection } = reader;
  const connect = () => {
    sessionStorage.setItem(AFTER_SIGN_IN, SENDERS_PATH);
    reader.connect();
  };
  // The open group and the search both live in the address (spec 035 FR-012).
  const go = (next: { group?: Group; q?: string }, replace = false) => {
    const g = next.group ?? group;
    const q = next.q ?? raw;
    setParams(
      { ...(g === 'waiting' ? {} : { group: g }), ...(q === '' ? {} : { q }) },
      { replace },
    );
  };
  const choose = (next: Group) => go({ group: next });
  const groups = useMemo(() => filterGroups(senders.groups, text), [senders.groups, text]);
  const search: Search = {
    raw,
    text,
    counts: {
      waiting: groups.waiting.length,
      approved: groups.approved.length,
      rejected: groups.rejected.length,
    },
    show: choose,
    clear: () => go({ q: '' }),
  };

  let body: React.ReactNode;
  if (!connection) {
    body = (
      <EmptyState
        title="Newsletters come from your Gmail."
        body="Connect Gmail and the app lists mail that looks like a newsletter here, for you to approve. It only reads; it never sends or deletes mail."
        actions={
          <Button variant="primary" onClick={connect}>
            Connect Gmail
          </Button>
        }
      />
    );
  } else if (senders.status === 'loading') {
    body = (
      <div aria-busy="true" aria-label="Loading senders" role="status">
        <div className="nr-skeleton__bar" style={{ width: '60%' }} />
        <div className="nr-skeleton__bar" style={{ width: '90%' }} />
        <div className="nr-skeleton__bar" style={{ width: '75%' }} />
      </div>
    );
  } else if (senders.status === 'error') {
    body = (
      <ErrorState
        title="Senders did not load."
        body={
          senders.offline
            ? 'You are offline. Nothing you decided was lost.'
            : 'The server did not answer. Nothing you decided was lost.'
        }
        actions={
          <Button variant="primary" onClick={senders.retry}>
            Try again
          </Button>
        }
      />
    );
  } else {
    body = (
      <>
        <div role="search" className="nr-senders__search">
          <SearchIcon />
          <input
            type="search"
            className="nr-senders__search-input"
            aria-label="Search senders"
            placeholder="Search senders by name or address"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={raw}
            onChange={(e) => go({ q: e.target.value }, true)}
          />
          {raw ? (
            <button
              type="button"
              className="nr-senders__search-clear"
              aria-label="Clear search"
              onClick={search.clear}
            >
              <ClearIcon />
            </button>
          ) : null}
        </div>
        <div role="tablist" aria-label="Senders" className="nr-segments">
          {GROUPS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`nr-senders-tab-${id}`}
              aria-selected={group === id}
              aria-controls="nr-senders-panel"
              className="nr-segments__tab"
              onClick={() => choose(id)}
            >
              {label} <span className="nr-segments__count">{groups[id].length}</span>
            </button>
          ))}
        </div>
        <div role="tabpanel" id="nr-senders-panel" aria-labelledby={`nr-senders-tab-${group}`}>
          <GroupPanel
            group={group}
            list={groups[group]}
            senders={senders}
            search={search}
            previews={api.previews}
            account={connection.email}
            ask={setAsking}
          />
        </div>
      </>
    );
  }

  return (
    <div className="nr-screen">
      <main className="nr-app__body">
        <div className="nr-page">
          {wide ? null : (
            <Link to="/sources" className="nr-back">
              <span aria-hidden="true">‹</span> Sources
            </Link>
          )}
          <h1 className="nr-page__title">Newsletter senders</h1>
          <p className="nr-page__intro">
            Gmail mail that looks like a newsletter. Until you decide, the app keeps only the
            subject and first line of a sender’s 5 latest emails. Rejecting a sender deletes them.
          </p>
          {connection?.needsReconnectSince ? (
            <div role="alert" className="nr-callout">
              <p className="nr-text">
                Google stopped the Gmail connection. Your decisions still save, but new mail will
                not arrive until you connect again.
              </p>
              <Button variant="primary" onClick={connect}>
                Connect Gmail
              </Button>
            </div>
          ) : null}
          {body}
        </div>
      </main>
      {asking ? (
        <Confirm
          {...(asking.kind === 'all'
            ? {
                title: `Reject all ${plural(asking.count, 'waiting sender', 'waiting senders')}?`,
                body: 'The app deletes the recent email previews it kept for them. Their mail stays in Gmail; the app just stops asking. You can undo straight after.',
                confirm: `Reject ${asking.count}`,
              }
            : {
                title: `Reject ${senderName(asking.sender)}?`,
                body: `${asking.count === null ? 'Its stored newsletters' : `Its ${plural(asking.count, 'stored newsletter', 'stored newsletters')}`} will be deleted from your feed now. This cannot be undone. You can approve it again later; that brings back only the last 30 days.`,
                confirm:
                  asking.count === null ? 'Reject and delete' : `Reject and delete ${asking.count}`,
              })}
          onConfirm={() => {
            if (asking.kind === 'all') senders.rejectAllWaiting();
            else senders.reject(asking.sender.id);
            setAsking(null);
          }}
          onCancel={() => setAsking(null)}
        />
      ) : null}
      {senders.message ? (
        <div role={senders.message.error ? 'alert' : 'status'} className="nr-undo">
          <span>{senders.message.text}</span>
          {senders.message.undo ? <Button onClick={senders.message.undo}>Undo</Button> : null}
        </div>
      ) : null}
    </div>
  );
}

function GroupPanel({
  group,
  list,
  senders,
  search,
  previews,
  account,
  ask,
}: {
  group: Group;
  list: Sender[];
  senders: SendersState;
  search: Search;
  previews: NewsletterApi['previews'];
  /** The connected Gmail account, for each preview's "Open in Gmail" (spec 054). */
  account: string;
  ask: (asking: Asking) => void;
}) {
  const now = new Date();
  const row = (s: Sender, children: React.ReactNode) => (
    <SenderRow key={s.id} sender={s} text={search.text}>
      {children}
    </SenderRow>
  );
  if (search.text && list.length === 0) return <NoMatch group={group} search={search} />;
  const found = search.text ? (
    <h2 className="nr-label">
      {plural(list.length, 'match', 'matches')} for “{search.raw.trim()}”
    </h2>
  ) : null;
  if (group === 'waiting') {
    if (list.length === 0) {
      return (
        <EmptyState
          title="No senders waiting."
          body="When Gmail mail looks like a newsletter, its sender shows up here for you to approve or reject."
        />
      );
    }
    return (
      <>
        <div className="nr-senders__head">
          {found ?? <h2 className="nr-label">Newest first</h2>}
          {found ? (
            <span className="nr-senders__off">Reject all is off while searching</span>
          ) : (
            <button
              type="button"
              className="nr-linkbutton"
              onClick={() => ask({ kind: 'all', count: list.length })}
            >
              Reject all waiting
            </button>
          )}
        </div>
        <ul className="nr-senders__list">
          {list.map((s) => (
            <WaitingRow
              key={s.id}
              sender={s}
              text={search.text}
              previews={previews}
              account={account}
              seen={firstSeenLabel(s.first_seen_at, now)}
              approve={senders.approve}
              reject={senders.reject}
            />
          ))}
        </ul>
      </>
    );
  }
  if (group === 'approved') {
    if (list.length === 0) {
      return (
        <EmptyState
          title="No approved senders."
          body="Approve a waiting sender to bring its newsletters into your feed."
        />
      );
    }
    return (
      <>
        {found ? <div className="nr-senders__head">{found}</div> : null}
        <ul className="nr-senders__list">
          {list.map((s) => (
            <ApprovedRow
              key={s.id}
              sender={s}
              text={search.text}
              // Unknown until the counts arrive: never show a false "0 stored newsletters".
              count={senders.stored[s.id] ?? null}
              setAlwaysLoad={senders.setAlwaysLoad}
              reject={(count) => ask({ kind: 'approved', sender: s, count })}
            />
          ))}
        </ul>
      </>
    );
  }
  if (list.length === 0) {
    return (
      <EmptyState
        title="No rejected senders."
        body="Senders you reject show up here, so you can change your mind."
      />
    );
  }
  return (
    <>
      {found ? <div className="nr-senders__head">{found}</div> : null}
      <ul className="nr-senders__list">
        {list.map((s) =>
          row(
            s,
            <>
              <div className="nr-sender__actions">
                <Button
                  aria-label={`Approve ${senderName(s)}`}
                  onClick={() => senders.approve(s.id)}
                >
                  Approve
                </Button>
              </div>
            </>,
          ),
        )}
      </ul>
      <p className="nr-text nr-senders__note">
        Approving a rejected sender brings back its newsletters from the last 30 days.
      </p>
    </>
  );
}

/** Text with the first match of the search shown strong, as a reading aid (spec 035 mockups). */
function Marked({ value, text }: { value: string; text: string }) {
  const [before, match, after] = splitMatch(value, text);
  if (match === undefined) return <>{value}</>;
  return (
    <>
      {before}
      <strong className="nr-sender__match">{match}</strong>
      {after}
    </>
  );
}

function SenderRow({
  sender,
  text,
  lead,
  under,
  children,
}: {
  sender: Sender;
  text: string;
  lead?: React.ReactNode;
  /** Shown inside the name block, under the address (waiting rows' time, spec 052). */
  under?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <li className={lead ? 'nr-sender nr-sender--caret' : 'nr-sender'}>
      {lead}
      <div className="nr-sender__who">
        <p className="nr-sender__name">
          <Marked value={senderName(sender)} text={text} />
        </p>
        <p className="nr-sender__address">
          <Marked value={sender.address} text={text} />
        </p>
        {under}
      </div>
      {children}
    </li>
  );
}

/** A waiting sender: caret, name and time, Approve and Reject, and its recent emails (spec 052); also in setup (spec 062). */
export function WaitingRow({
  sender,
  text,
  previews,
  account,
  seen,
  approve,
  reject,
}: {
  sender: Sender;
  text: string;
  previews: NewsletterApi['previews'];
  account: string;
  seen: string;
  approve: (id: string) => void;
  reject: (id: string) => void;
}) {
  const { caret, panel } = useSenderPreviews(sender, previews, { account });
  return (
    <SenderRow
      sender={sender}
      text={text}
      lead={caret}
      under={
        <p className="nr-sender__meta">
          <span>{seen}</span>
        </p>
      }
    >
      <Actions sender={sender} approve={approve} reject={reject} />
      {panel}
    </SenderRow>
  );
}

/** An approved sender: caret, name and stored count, Reject, and its settings (spec 055). */
function ApprovedRow({
  sender,
  text,
  count,
  setAlwaysLoad,
  reject,
}: {
  sender: Sender;
  text: string;
  count: number | null;
  setAlwaysLoad: (id: string, on: boolean) => void;
  reject: (count: number | null) => void;
}) {
  const { caret, panel } = useSenderSettings(sender, setAlwaysLoad);
  return (
    <SenderRow
      sender={sender}
      text={text}
      lead={caret}
      under={
        <p className="nr-sender__meta">
          <span>
            {count === null
              ? 'Counting stored newsletters…'
              : plural(count, 'stored newsletter', 'stored newsletters')}
          </span>
        </p>
      }
    >
      <div className="nr-sender__actions">
        <Button aria-label={`Reject ${senderName(sender)}`} onClick={() => reject(count)}>
          Reject
        </Button>
      </div>
      {panel}
    </SenderRow>
  );
}

/** A search with no match in this group: name the groups that match, or offer to clear. */
function NoMatch({ group, search }: { group: Group; search: Search }) {
  const shown = `“${search.raw.trim()}”`;
  const elsewhere = GROUPS.filter(({ id }) => id !== group && search.counts[id] > 0);
  if (elsewhere.length === 0) {
    return (
      <EmptyState
        title={`No sender matches ${shown}.`}
        body="Search looks at sender names and addresses in Waiting, Approved and Rejected."
        actions={<Button onClick={search.clear}>Clear search</Button>}
      />
    );
  }
  return (
    <EmptyState
      title={`No ${GROUP_NAME[group].toLowerCase()} sender matches ${shown}.`}
      body={`${elsewhere.map(({ id, label }) => `${plural(search.counts[id], 'match', 'matches')} in ${label}`).join(', ')}.`}
      actions={elsewhere.map(({ id, label }) => (
        <Button key={id} onClick={() => search.show(id)}>
          Show {label}
        </Button>
      ))}
    />
  );
}

const SearchIcon = () => (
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
);

const ClearIcon = () => (
  <svg aria-hidden="true" className="nr-senders__icon" viewBox="0 0 24 24" width="18" height="18">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

function Actions({
  sender,
  approve,
  reject,
}: {
  sender: Sender;
  approve: (id: string) => void;
  reject: (id: string) => void;
}) {
  const name = senderName(sender);
  return (
    <div className="nr-sender__actions">
      <Button variant="primary" aria-label={`Approve ${name}`} onClick={() => approve(sender.id)}>
        Approve
      </Button>
      <Button aria-label={`Reject ${name}`} onClick={() => reject(sender.id)}>
        Reject
      </Button>
    </div>
  );
}
