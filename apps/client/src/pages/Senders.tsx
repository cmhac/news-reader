import { Button, EmptyState, ErrorState } from '@news-reader/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import type { ConnectionState } from '../auth/useConnection';
import type { GmailSenderMatch, NewsletterApi, Sender } from '../data/sendersApi';
import { Confirm } from '../senders/Confirm';
import { firstSeenLabel, senderName } from '../senders/labels';
import { useSenderPreviews } from '../senders/SenderPreviews';
import { filterGroups, searchText, splitMatch } from '../senders/search';
import { useGmailSearch, type GmailSearchState } from '../senders/useGmailSearch';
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

/** The search as typed and in its normalised form. */
interface Search {
  raw: string;
  text: string;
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

/** Review newsletters (spec 092 name): decide about waiting senders and change past decisions. */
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
      {
        ...(g === 'waiting' ? {} : { group: g }),
        ...(q === '' ? {} : { q }),
        ...(finding ? { find: '1' } : {}),
      },
      { replace },
    );
  };
  const choose = (next: Group) => go({ group: next });
  const groups = useMemo(() => filterGroups(senders.groups, text), [senders.groups, text]);
  // Spec 095: the search also looks in the reader's Gmail; `find=1` (from Sources) focuses it.
  const gmail = useGmailSearch(api.searchGmail, raw, (a, n) => Boolean(senders.has(a, n)));
  const finding = params.get('find') === '1';
  const input = useRef<HTMLInputElement>(null);
  const ready = senders.status === 'ready' && Boolean(connection);
  useEffect(() => {
    if (finding && ready) input.current?.focus();
  }, [finding, ready]);
  const searchesGmail = Boolean(api.searchGmail);
  const search: Search = {
    raw,
    text,
  };
  const clear = () => go({ q: '' });

  let body: React.ReactNode;
  if (!connection) {
    body = (
      <EmptyState
        title="Newsletters come from your Gmail."
        body="News reader lists senders that look like newsletters, and you choose which to add. It never sends or deletes your mail."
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
        <form
          role="search"
          className="nr-senders__search"
          onSubmit={(e) => {
            e.preventDefault();
            gmail.now();
          }}
        >
          <SearchIcon />
          <input
            ref={input}
            type="search"
            enterKeyHint="search"
            className="nr-senders__search-input"
            aria-label={searchesGmail ? 'Search your senders and Gmail' : 'Search senders'}
            placeholder={
              searchesGmail ? 'Search your senders and Gmail' : 'Search senders by name or address'
            }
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
              onClick={clear}
            >
              <ClearIcon />
            </button>
          ) : null}
        </form>
        {text ? (
          <SearchResults
            groups={groups}
            senders={senders}
            search={search}
            gmail={gmail.state}
            retry={gmail.now}
            reconnect={connect}
            inGmailToo={searchesGmail}
          />
        ) : (
          <>
            <div role="tablist" aria-label="Sender groups" className="nr-segments">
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
                  {label} <span className="nr-segments__count">{senders.groups[id].length}</span>
                </button>
              ))}
            </div>
            <div role="tabpanel" id="nr-senders-panel" aria-labelledby={`nr-senders-tab-${group}`}>
              <GroupPanel
                group={group}
                list={senders.groups[group]}
                senders={senders}
                previews={api.previews}
                account={connection.email}
                ask={setAsking}
              />
            </div>
            {searchesGmail && group === 'waiting' ? (
              <p className="nr-text nr-senders__note">
                Looking for a newsletter that isn’t here? Type its name or part of its address
                above. The search also looks at the last 3 months of your Gmail, never Spam or
                Trash, and keeps nothing about senders you don’t add.
              </p>
            ) : null}
          </>
        )}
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
          <h1 className="nr-page__title">Review newsletters</h1>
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
                body: rejectText(asking.count),
                confirm:
                  asking.count === null
                    ? 'Reject and delete'
                    : asking.count === 0
                      ? 'Reject'
                      : `Reject and delete ${asking.count}`,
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

/** What rejecting an approved sender deletes. Saved newsletters stay (spec 100). */
function rejectText(count: number | null): string {
  if (count === 0)
    return 'This deletes no newsletters, and any you saved stay. If you approve it again, only the last 30 days come back.';
  const what = count === null ? 'newsletters' : plural(count, 'newsletter', 'newsletters');
  return `This deletes its ${what} from News reader, except any you saved. It can’t be undone. If you approve it again, only the last 30 days come back.`;
}

function GroupPanel({
  group,
  list,
  senders,
  previews,
  account,
  ask,
}: {
  group: Group;
  list: Sender[];
  senders: SendersState;
  previews: NewsletterApi['previews'];
  /** The connected Gmail account, for each preview's "Open in Gmail" (spec 054). */
  account: string;
  ask: (asking: Asking) => void;
}) {
  const now = new Date();
  const row = (s: Sender, children: React.ReactNode) => (
    <SenderRow key={s.id} sender={s} text="">
      {children}
    </SenderRow>
  );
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
          <h2 className="nr-label">Newest first</h2>
          <button
            type="button"
            className="nr-linkbutton"
            onClick={() => ask({ kind: 'all', count: list.length })}
          >
            Reject all waiting
          </button>
        </div>
        <ul className="nr-senders__list">
          {list.map((s) => (
            <WaitingRow
              key={s.id}
              sender={s}
              text=""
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
        <ul className="nr-senders__list">
          {list.map((s) => (
            <ApprovedRow
              key={s.id}
              sender={s}
              text=""
              // Unknown until the counts arrive: never show a false "0 stored newsletters".
              count={senders.stored[s.id] ?? null}
              reject={() =>
                ask({ kind: 'approved', sender: s, count: senders.deletedByReject(s.id) })
              }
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

/** An approved sender: name, address, stored count and Reject (no image setting, spec 081). */
function ApprovedRow({
  sender,
  text,
  count,
  reject,
}: {
  sender: Sender;
  text: string;
  count: number | null;
  reject: () => void;
}) {
  return (
    <SenderRow
      sender={sender}
      text={text}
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
        <Button aria-label={`Reject ${senderName(sender)}`} onClick={reject}>
          Reject
        </Button>
      </div>
    </SenderRow>
  );
}

/** What the row says under a sender of yours in the search results. */
function senderNote(sender: Sender, stored: Record<string, number>): string {
  if (sender.status === 'pending') return 'Waiting for review';
  if (sender.status === 'rejected') return 'You rejected it';
  const count = stored[sender.id];
  return count === undefined
    ? 'Counting stored newsletters…'
    : plural(count, 'stored newsletter', 'stored newsletters');
}

/** With a term (spec 095): your matching senders, then senders new to you in Gmail. */
function SearchResults({
  groups,
  senders,
  search,
  gmail,
  retry,
  reconnect,
  inGmailToo,
}: {
  inGmailToo: boolean;
  groups: Record<Group, Sender[]>;
  senders: SendersState;
  search: Search;
  gmail: GmailSearchState;
  retry: () => void;
  reconnect: () => void;
}) {
  const mine = [...groups.waiting, ...groups.approved, ...groups.rejected];
  const shown = `“${search.raw.trim()}”`;
  const settled = gmail.status !== 'loading';
  const inGmail = gmail.status === 'ok' ? gmail.senders.length : 0;
  return (
    <>
      <div className="nr-senders__head">
        <h2 className="nr-label">Your senders</h2>
        <span className="nr-senders__count">{mine.length}</span>
      </div>
      {mine.length === 0 ? (
        <p className="nr-text nr-senders__none">None of your senders match {shown}.</p>
      ) : (
        <ul className="nr-senders__list">
          {mine.map((s) => (
            <SenderRow
              key={s.id}
              sender={s}
              text={search.text}
              under={<p className="nr-sender__meta">{senderNote(s, senders.stored)}</p>}
            >
              <div className="nr-sender__actions">
                {s.status === 'approved' ? (
                  <Following />
                ) : (
                  <Button
                    variant={s.status === 'pending' ? 'primary' : 'secondary'}
                    aria-label={`${s.status === 'pending' ? 'Approve' : 'Add again'} ${senderName(s)}`}
                    onClick={() => senders.approve(s.id)}
                  >
                    {s.status === 'pending' ? 'Approve' : 'Add again'}
                  </Button>
                )}
              </div>
            </SenderRow>
          ))}
        </ul>
      )}
      {inGmailToo ? (
        <>
          <div className="nr-senders__head">
            <h2 className="nr-label">In your Gmail</h2>
            <span className="nr-senders__count">New to you</span>
          </div>
          <GmailMatches
            gmail={gmail}
            text={search.text}
            shown={shown}
            nothingMine={mine.length === 0}
            senders={senders}
            retry={retry}
            reconnect={reconnect}
          />
        </>
      ) : null}
      <p role="status" className="nr-sr-only">
        {!inGmailToo
          ? `${mine.length} of your senders`
          : settled
            ? `${mine.length} of your senders, ${inGmail} in your Gmail`
            : ''}
      </p>
    </>
  );
}

function GmailMatches({
  gmail,
  text,
  shown,
  nothingMine,
  senders,
  retry,
  reconnect,
}: {
  gmail: GmailSearchState;
  text: string;
  shown: string;
  nothingMine: boolean;
  senders: SendersState;
  retry: () => void;
  reconnect: () => void;
}) {
  if (gmail.status === 'idle') {
    return (
      <p className="nr-text nr-senders__none">Type at least 2 letters to search your Gmail.</p>
    );
  }
  if (gmail.status === 'loading') {
    return (
      <div
        aria-busy="true"
        role="status"
        aria-label="Searching your Gmail"
        className="nr-gmail-wait"
      >
        <p className="nr-text">Searching your Gmail…</p>
        <div className="nr-skeleton__bar" style={{ width: '55%' }} />
        <div className="nr-skeleton__bar" style={{ width: '80%' }} />
        <div className="nr-skeleton__bar" style={{ width: '40%' }} />
      </div>
    );
  }
  if (gmail.status === 'failed') {
    return (
      <div className="nr-gmail-failed">
        <p className="nr-text">Couldn’t search your Gmail. Check your connection and try again.</p>
        <Button onClick={retry}>Try again</Button>
      </div>
    );
  }
  if (gmail.status === 'reconnect') {
    return (
      <div className="nr-gmail-failed">
        <p className="nr-text">
          Google stopped the Gmail connection, so the app can’t search your Gmail. Connect again to
          search it.
        </p>
        <Button variant="primary" onClick={reconnect}>
          Connect Gmail
        </Button>
      </div>
    );
  }
  if (gmail.senders.length === 0) {
    return (
      <p className="nr-text nr-senders__none">
        No senders in the last 3 months of your Gmail match {shown}
        {nothingMine ? ' either' : ''}. Try part of the address, like the word after the @.
      </p>
    );
  }
  const now = new Date();
  return (
    <ul className="nr-senders__list">
      {gmail.senders.map((m) => (
        <GmailRow
          key={`${m.address}\n${m.display_name ?? ''}`}
          match={m}
          text={text}
          now={now}
          added={senders.has(m.address, m.display_name)?.status === 'approved'}
          add={() => senders.add(m)}
        />
      ))}
    </ul>
  );
}

/** "Newest email yesterday", "Newest email 3 days ago". */
const newestLabel = (iso: string, now: Date) => {
  const label = firstSeenLabel(iso, now);
  return `Newest email ${label === 'Yesterday' || label === 'Just now' ? label.toLowerCase() : label}`;
};

function GmailRow({
  match,
  text,
  now,
  added,
  add,
}: {
  match: GmailSenderMatch;
  text: string;
  now: Date;
  added: boolean;
  add: () => void;
}) {
  const name = match.display_name || match.address;
  return (
    <li className="nr-sender">
      <div className="nr-sender__who">
        <p className="nr-sender__name">
          <Marked value={name} text={text} />
        </p>
        <p className="nr-sender__address">
          <Marked value={match.address} text={text} />
        </p>
        <p className="nr-sender__meta">{newestLabel(match.newest_at, now)}</p>
        {match.subjects.length > 0 ? (
          <ul className="nr-gmail-subjects" aria-label={`Recent subjects from ${name}`}>
            {match.subjects.map((subject, i) => (
              <li key={i}>{subject}</li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="nr-sender__actions">
        {added ? (
          <Following />
        ) : (
          <Button variant="primary" aria-label={`Add ${name}`} onClick={add}>
            <PlusIcon /> Add
          </Button>
        )}
      </div>
    </li>
  );
}

const Following = () => (
  <span className="nr-following">
    <svg aria-hidden="true" className="nr-senders__icon" viewBox="0 0 24 24" width="16" height="16">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
    Following
  </span>
);

const PlusIcon = () => (
  <svg aria-hidden="true" className="nr-senders__icon" viewBox="0 0 24 24" width="16" height="16">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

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
