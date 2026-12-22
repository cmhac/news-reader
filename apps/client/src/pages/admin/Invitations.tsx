import { Button, Switch } from '@news-reader/ui';
import { useState } from 'react';
import { sentLine, type AdminInvitation } from '../../data/invitations';
import type { ReadyState } from '../../shell/AppContext';
import type { AdminStore } from '../Admin';
import { ConfirmSheet } from './ConfirmSheet';
import { Failed } from './Failed';
import { invitationLine } from './format';
import { InviteSheet } from './InviteSheet';

type Ask = { kind: 'cancel'; invitation: AdminInvitation } | { kind: 'open-signup' };

/** Spec 096: the invite-only switch, the invitations and the Invite sheet, above the accounts. */
export function Invitations({ app, store }: { app: ReadyState; store: AdminStore }) {
  const api = app.adminApi;
  const me = app.reader.signedInAs;
  const [ask, setAsk] = useState<Ask | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [showAccepted, setShowAccepted] = useState(false);
  const { invitations, inviteOnly } = store;
  const now = new Date();

  const act = async (key: string, work: () => Promise<string>) => {
    setBusy(key);
    setProblem(null);
    try {
      store.say(await work());
      setAsk(null);
      await store.loadUsers();
    } catch (error) {
      if (ask) setProblem((error as Error).message);
      else store.say((error as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const setOnly = (on: boolean) =>
    act('switch', async () => {
      await api.setInviteOnly(on);
      return on ? 'Invite-only is on' : 'Sign-up is open to anyone';
    });

  const open = invitations !== null && invitations !== 'error' ? invitations : [];
  const waiting = open.filter((i) => i.state !== 'accepted');
  const accepted = open.filter((i) => i.state === 'accepted');

  let list;
  if (invitations === null) list = null;
  else if (invitations === 'error')
    list = <Failed what="invitations" onRetry={() => void store.loadUsers()} />;
  else
    list = (
      <section aria-labelledby="nr-admin-invitations">
        <h2 className="nr-label nr-admin__rule" id="nr-admin-invitations">
          Invitations · {waiting.length} waiting
        </h2>
        {waiting.length === 0 ? (
          <p className="nr-admin-row__meta nr-admin-message">No open invitations</p>
        ) : null}
        {waiting.map((invitation) => (
          <div
            key={invitation.id}
            className="nr-admin-account"
            role="group"
            aria-label={invitation.email}
          >
            <p className="nr-admin-account__head">
              <span className="nr-admin-row__name">{invitation.email}</span>
              <span className="nr-admin-flag nr-admin-flag--plain">
                {invitation.state === 'expired' ? 'Expired' : 'Waiting'}
              </span>
            </p>
            <p className="nr-admin-row__meta">{invitationLine(invitation, me, now)}</p>
            {invitation.sendFailed ? (
              <p>
                <span className="nr-admin-flag">Email not sent. Use Resend to try again.</span>
              </p>
            ) : null}
            <div className="nr-actions">
              <Button
                disabled={busy !== null}
                onClick={() =>
                  void act(invitation.id, async () =>
                    sentLine(await api.resendInvitation(invitation.id)),
                  )
                }
              >
                {busy === invitation.id ? 'Sending…' : 'Resend'}
              </Button>
              <Button
                disabled={busy !== null}
                onClick={() => {
                  setProblem(null);
                  setAsk({ kind: 'cancel', invitation });
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        ))}
        {accepted.length > 0 ? (
          <>
            <button
              type="button"
              className="nr-linkbutton nr-admin__more"
              aria-expanded={showAccepted}
              onClick={() => setShowAccepted(!showAccepted)}
            >
              {showAccepted ? 'Hide accepted' : `Show ${accepted.length} accepted`}
            </button>
            {showAccepted
              ? accepted.map((invitation) => (
                  <div
                    key={invitation.id}
                    className="nr-admin-account"
                    role="group"
                    aria-label={invitation.email}
                  >
                    <p className="nr-admin-row__name">{invitation.email}</p>
                    <p className="nr-admin-row__meta">{invitationLine(invitation, me, now)}</p>
                  </div>
                ))
              : null}
          </>
        ) : null}
      </section>
    );

  return (
    <>
      {inviteOnly === null ? null : (
        <section className="nr-admin-setting" aria-labelledby="nr-admin-invite-only">
          <div className="nr-admin-setting__row">
            <h2 className="nr-admin-row__name" id="nr-admin-invite-only">
              Invite-only sign-up
            </h2>
            {app.owner ? (
              <Switch
                label="Invite-only sign-up"
                checked={inviteOnly}
                disabled={busy !== null}
                onChange={(on) => {
                  setProblem(null);
                  if (on) void setOnly(true);
                  else setAsk({ kind: 'open-signup' });
                }}
              />
            ) : (
              <span className="nr-admin-setting__state">{inviteOnly ? 'On' : 'Off'}</span>
            )}
          </div>
          <p className="nr-admin-row__meta">
            {inviteOnly
              ? 'Only invited addresses can create an account. Existing accounts aren’t affected.'
              : 'Anyone can create an account'}
          </p>
          {app.owner ? null : <p className="nr-admin-row__meta">Only the owner can change this</p>}
        </section>
      )}
      {list}
      {store.inviting ? (
        <InviteSheet
          onClose={() => store.setInviting(false)}
          onSend={async (email) => {
            const outcome = await api.invite(email);
            store.setInviting(false);
            store.say(sentLine(outcome));
            await store.loadUsers();
          }}
        />
      ) : null}
      {ask?.kind === 'cancel' ? (
        <ConfirmSheet
          title={`Cancel invitation for ${ask.invitation.email}?`}
          confirmLabel="Cancel invitation"
          cancelLabel="Keep it"
          busy={busy !== null}
          problem={problem}
          onConfirm={() =>
            void act('cancel', async () => {
              await api.cancelInvitation(ask.invitation.id);
              return `Invitation for ${ask.invitation.email} cancelled`;
            })
          }
          onCancel={() => setAsk(null)}
        >
          {ask.invitation.email} can’t create an account, and the link in the email stops working
        </ConfirmSheet>
      ) : null}
      {ask?.kind === 'open-signup' ? (
        <ConfirmSheet
          title="Turn off invite-only?"
          confirmLabel="Open sign-up"
          cancelLabel="Keep invite-only"
          busy={busy !== null}
          problem={problem}
          onConfirm={() => void setOnly(false)}
          onCancel={() => setAsk(null)}
        >
          Anyone can create an account, by email or with Google. Waiting invitations keep working.
          Gmail stays limited to each person’s own address.
        </ConfirmSheet>
      ) : null}
    </>
  );
}
