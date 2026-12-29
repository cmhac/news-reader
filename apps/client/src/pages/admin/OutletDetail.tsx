import { Button } from '@news-reader/ui';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { AdminAccount, AdminOutlet } from '../../data/adminApi';
import { DirectoryError, proofFor, type Evidence } from '../../data/bluesky';
import type { ReadyState } from '../../shell/AppContext';
import { saying, type AdminStore } from '../Admin';
import { FeedSkeleton } from '../FeedStates';
import { Failed } from './Failed';
import { when } from '../sources/when';
import { ConfirmSheet } from './ConfirmSheet';
import { Domains } from './Domains';
import { accountLine, outletState, PROOF } from './format';
import { SharedLinks } from './SharedLinks';
import { mostlySkipped } from './skipped';
import { SkippedLinks } from './SkippedLinks';

const message = (error: unknown) =>
  (error as Error)?.message || 'That didn’t work. Nothing changed. Try again.';

/** What a handle check found: still the same, or a new handle with its proof. */
type Checked =
  | { kind: 'same' }
  | { kind: 'moved'; handle: string; evidence: Evidence }
  | { kind: 'problem'; text: string };

function AccountCard({
  app,
  store,
  outlet,
  account,
  onRemove,
}: {
  app: ReadyState;
  store: AdminStore;
  outlet: AdminOutlet;
  account: AdminAccount;
  onRemove: () => void;
}) {
  const api = app.adminApi;
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const now = new Date();

  const act = async (work: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (error) {
      setProblem(message(error));
    } finally {
      setBusy(false);
    }
  };
  const toggle = () =>
    act(async () => {
      await api.setAccountActive(account.id, !account.active);
      store.say(account.active ? `@${account.handle} paused` : `@${account.handle} resumed`);
      await store.loadCatalogue();
    });
  const check = () =>
    act(async () => {
      setChecked(null);
      try {
        const handle = await api.handleOf(account.did);
        if (handle === null) {
          setChecked({ kind: 'problem', text: 'This Bluesky account no longer exists' });
          return;
        }
        if (handle === account.handle) {
          setChecked({ kind: 'same' });
          return;
        }
        const identity = await api.lookUp(handle);
        setChecked({ kind: 'moved', handle, evidence: proofFor(identity, outlet.domain) });
      } catch (error) {
        setChecked({
          kind: 'problem',
          text:
            error instanceof DirectoryError ? error.message : 'Couldn’t reach Bluesky. Try again.',
        });
      }
    });
  const use = (handle: string, evidence: Evidence) =>
    act(async () => {
      await api.updateHandle(account.id, handle, evidence);
      setChecked(null);
      store.say(`Handle changed to @${handle}`);
      await store.loadCatalogue();
    });

  return (
    <div className="nr-admin-account" role="group" aria-label={`@${account.handle}`}>
      <p className="nr-admin-account__head">
        <span className="nr-admin-account__handle">@{account.handle}</span>
        <span className="nr-admin-account__state">{account.active ? 'Active' : 'Paused'}</span>
      </p>
      <p className="nr-admin-row__meta">Proof: {PROOF[account.evidence]}</p>
      <p className="nr-admin-row__meta">{accountLine(account, now)}</p>
      {account.handleMovedSince ? (
        <p className="nr-callout nr-admin-callout">
          @{account.handle} no longer points to this account (noticed{' '}
          {when(account.handleMovedSince, now)}), so reading stopped. Check the handle to see where
          it went.
        </p>
      ) : account.failures > 0 ? (
        <p className="nr-callout nr-admin-callout">
          The last {account.failures === 1 ? 'read' : `${account.failures} reads`} failed. Next try
          within 10 minutes. <Link to="/admin/runs">See runs</Link>
        </p>
      ) : outlet.active && mostlySkipped(account) ? (
        <SkippedLinks api={api} store={store} outlet={outlet} account={account} />
      ) : null}
      {checked?.kind === 'same' ? (
        <p role="status" className="nr-message">
          The handle is still correct
        </p>
      ) : null}
      {checked?.kind === 'problem' ? (
        <p role="alert" className="nr-message">
          {checked.text}
        </p>
      ) : null}
      {checked?.kind === 'moved' ? (
        <div className="nr-callout nr-admin-callout">
          <p className="nr-admin-callout__text">
            The account is now @{checked.handle} (proof: {PROOF[checked.evidence]})
          </p>
          <div className="nr-actions">
            <Button
              variant="primary"
              disabled={busy}
              onClick={() => void use(checked.handle, checked.evidence)}
            >
              Use @{checked.handle}
            </Button>
          </div>
        </div>
      ) : null}
      {problem ? (
        <p role="alert" className="nr-message">
          {problem}
        </p>
      ) : null}
      <div className="nr-actions">
        <Button disabled={busy} onClick={() => void toggle()}>
          {account.active ? 'Pause' : 'Resume'}
        </Button>
        <Button disabled={busy} onClick={() => void check()}>
          {busy && !checked ? 'Checking…' : 'Check handle'}
        </Button>
        <Button disabled={busy} onClick={onRemove}>
          Remove
        </Button>
      </div>
    </div>
  );
}

type Sheet = { kind: 'account'; account: AdminAccount } | { kind: 'outlet' } | null;

/** One outlet: its details, its accounts and their health, and every change (spec 078 US1). */
export function OutletDetail({
  app,
  store,
  id,
}: {
  app: ReadyState;
  store: AdminStore;
  id: string;
}) {
  const api = app.adminApi;
  const navigate = useNavigate();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [sheetProblem, setSheetProblem] = useState<string | null>(null);

  const back = (
    <Link to="/admin/outlets" className="nr-back">
      ‹ Outlets
    </Link>
  );
  if (store.outlets === null) return <FeedSkeleton />;
  if (store.outlets === 'error') {
    return (
      <>
        {back}
        <Failed what="this outlet" onRetry={() => void store.loadCatalogue()} />
      </>
    );
  }
  const outlet = store.outlets.find((o) => o.id === id);
  if (!outlet) {
    return (
      <>
        {back}
        <p className="nr-text">That outlet is no longer listed</p>
      </>
    );
  }
  const accounts = store.accounts.filter((a) => a.sourceId === outlet.id);

  const toggle = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await api.setOutletActive(outlet.id, !outlet.active);
      store.say(outlet.active ? `${outlet.name} paused` : `${outlet.name} resumed`);
      await store.loadCatalogue();
    } catch (error) {
      setProblem(message(error));
    } finally {
      setBusy(false);
    }
  };
  const confirm = async (typed: string) => {
    setBusy(true);
    setSheetProblem(null);
    try {
      if (sheet?.kind === 'account') {
        await api.removeAccount(sheet.account.id);
        store.say(`Removed @${sheet.account.handle}. Its stories stay.`);
      } else {
        await api.removeOutlet(outlet.id, typed);
        navigate('/admin/outlets', saying(`${outlet.name} is removed`));
      }
      setSheet(null);
      await store.loadCatalogue();
    } catch (error) {
      setSheetProblem(message(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {back}
      <h2 className="nr-page__title">{outlet.name}</h2>
      <dl className="nr-admin-facts">
        <dt>Homepage</dt>
        <dd>{outlet.homepage}</dd>
        <dt>Paywall</dt>
        <dd>{outlet.paywalled ? 'Yes' : 'No'}</dd>
        <dt>State</dt>
        <dd>{outletState(outlet, accounts)}</dd>
        {outlet.shortLinks.length > 0 ? (
          <>
            <dt>Short links</dt>
            <dd>{outlet.shortLinks.join(', ')}</dd>
          </>
        ) : null}
        {outlet.addedAutomatically ? (
          <>
            <dt>Added</dt>
            <dd>Automatically, from a trend</dd>
          </>
        ) : null}
      </dl>
      {problem ? (
        <p role="alert" className="nr-message">
          {problem}
        </p>
      ) : null}
      <div className="nr-actions">
        <Button onClick={() => navigate(`/admin/outlets/${outlet.id}/edit`)}>Edit</Button>
        <Button disabled={busy} onClick={() => void toggle()}>
          {outlet.active ? 'Pause outlet' : 'Resume outlet'}
        </Button>
      </div>
      <Domains api={api} store={store} outlet={outlet} />
      <SharedLinks api={api} outlet={outlet} />
      <h3 className="nr-label nr-admin__rule">Bluesky accounts · {accounts.length}</h3>
      {accounts.length === 0 ? (
        <p className="nr-text">No accounts. Stories come from shared links only.</p>
      ) : null}
      {accounts.map((account) => (
        <AccountCard
          key={account.id}
          app={app}
          store={store}
          outlet={outlet}
          account={account}
          onRemove={() => {
            setSheetProblem(null);
            setSheet({ kind: 'account', account });
          }}
        />
      ))}
      <div className="nr-actions nr-admin__more">
        <Button onClick={() => navigate(`/admin/outlets/${outlet.id}/account`)}>
          + Add account
        </Button>
      </div>
      <h3 className="nr-label nr-admin__rule">Remove</h3>
      <p className="nr-text">
        Deletes the outlet, its accounts and its {outlet.itemCount.toLocaleString('en-US')}{' '}
        {outlet.itemCount === 1 ? 'story' : 'stories'} for every reader{' '}
      </p>
      <Button
        onClick={() => {
          setSheetProblem(null);
          setSheet({ kind: 'outlet' });
        }}
      >
        Remove outlet…
      </Button>
      {sheet?.kind === 'account' ? (
        <ConfirmSheet
          title={`Remove @${sheet.account.handle}?`}
          confirmLabel="Remove account"
          busy={busy}
          problem={sheetProblem}
          onConfirm={() => void confirm('')}
          onCancel={() => setSheet(null)}
        >
          News reader stops reading this account. Its stories stay.
        </ConfirmSheet>
      ) : null}
      {sheet?.kind === 'outlet' ? (
        <ConfirmSheet
          title={`Remove ${outlet.name}?`}
          confirmLabel="Remove outlet"
          typed={{ label: `Type ${outlet.name} to confirm`, expected: outlet.name }}
          busy={busy}
          problem={sheetProblem}
          onConfirm={(typed) => void confirm(typed)}
          onCancel={() => setSheet(null)}
        >
          This deletes {outlet.name}, its{' '}
          {accounts.length === 1 ? 'account' : `${accounts.length} accounts`} and its{' '}
          {outlet.itemCount.toLocaleString('en-US')} {outlet.itemCount === 1 ? 'story' : 'stories'}{' '}
          for every reader. It can’t be undone.
        </ConfirmSheet>
      ) : null}
    </>
  );
}
