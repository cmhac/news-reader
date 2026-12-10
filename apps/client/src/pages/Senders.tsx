import { Button, EmptyState, ErrorState, Switch } from '@news-reader/ui';
import { useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import type { ConnectionState } from '../auth/useConnection';
import type { NewsletterApi, Sender } from '../data/sendersApi';
import { Confirm } from '../senders/Confirm';
import { firstSeenLabel, reasonLabel, senderName } from '../senders/labels';
import { useSenders, type Group, type Senders as SendersState } from '../senders/useSenders';
import { useWaiting } from '../senders/useWaitingCount';
import { AFTER_SIGN_IN, useApp } from '../shell/AppContext';
import { useWide } from '../shell/useWide';

const GROUPS: { id: Group; label: string }[] = [
  { id: 'waiting', label: 'Waiting' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
];

const groupOf = (value: string | null): Group =>
  value === 'approved' || value === 'rejected' ? value : 'waiting';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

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
  const [asking, setAsking] = useState<Asking | null>(null);
  const { connection } = reader;
  const connect = () => {
    sessionStorage.setItem(AFTER_SIGN_IN, SENDERS_PATH);
    reader.connect();
  };
  const choose = (next: Group) => setParams(next === 'waiting' ? {} : { group: next });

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
              {label} <span className="nr-segments__count">{senders.groups[id].length}</span>
            </button>
          ))}
        </div>
        <div role="tabpanel" id="nr-senders-panel" aria-labelledby={`nr-senders-tab-${group}`}>
          <GroupPanel group={group} senders={senders} ask={setAsking} />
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
            Gmail mail that looks like a newsletter. Nothing from a sender is stored until you
            approve it.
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
                body: 'Nothing is stored from them, so nothing is deleted. Their mail stays in Gmail; the app just stops asking. You can undo straight after.',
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
  senders,
  ask,
}: {
  group: Group;
  senders: SendersState;
  ask: (asking: Asking) => void;
}) {
  const list = senders.groups[group];
  const now = new Date();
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
            <SenderRow key={s.id} sender={s}>
              <p className="nr-sender__meta">
                <span className="nr-chip">{reasonLabel(s.detected_as)}</span>
                <span>{firstSeenLabel(s.first_seen_at, now)}</span>
              </p>
              <Actions sender={s} approve={senders.approve} reject={senders.reject} />
            </SenderRow>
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
      <ul className="nr-senders__list">
        {list.map((s) => {
          // Unknown until the counts arrive: never show a false "0 stored newsletters".
          const count = senders.stored[s.id] ?? null;
          return (
            <SenderRow key={s.id} sender={s}>
              <p className="nr-sender__meta">
                {count === null
                  ? 'Counting stored newsletters…'
                  : plural(count, 'stored newsletter', 'stored newsletters')}
              </p>
              <div className="nr-sender__actions">
                <Button
                  aria-label={`Reject ${senderName(s)}`}
                  onClick={() => ask({ kind: 'approved', sender: s, count })}
                >
                  Reject
                </Button>
              </div>
              <div className="nr-sender__setting" role="group" aria-label={senderName(s)}>
                <span className="nr-sender__setting-text" aria-hidden="true">
                  Always load images
                </span>
                <Switch
                  checked={s.always_load_remote_images}
                  label="Always load images"
                  onChange={(on) => senders.setAlwaysLoad(s.id, on)}
                />
              </div>
            </SenderRow>
          );
        })}
      </ul>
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
        {list.map((s) => (
          <SenderRow key={s.id} sender={s}>
            <div className="nr-sender__actions">
              <Button aria-label={`Approve ${senderName(s)}`} onClick={() => senders.approve(s.id)}>
                Approve
              </Button>
            </div>
          </SenderRow>
        ))}
      </ul>
      <p className="nr-text nr-senders__note">
        Approving a rejected sender brings back its newsletters from the last 30 days.
      </p>
    </>
  );
}

function SenderRow({ sender, children }: { sender: Sender; children: React.ReactNode }) {
  return (
    <li className="nr-sender">
      <div className="nr-sender__who">
        <p className="nr-sender__name">{senderName(sender)}</p>
        <p className="nr-sender__address">{sender.address}</p>
      </div>
      {children}
    </li>
  );
}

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
