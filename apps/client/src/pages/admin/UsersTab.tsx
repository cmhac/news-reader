import { ActionMenu } from '@news-reader/ui';
import { useState } from 'react';
import type { AdminUser } from '../../data/adminApi';
import type { ReadyState } from '../../shell/AppContext';
import type { AdminStore } from '../Admin';
import { FeedSkeleton } from '../FeedStates';
import { ConfirmSheet } from './ConfirmSheet';
import { Failed } from './Failed';
import { Invitations } from './Invitations';
import { shortDate, userLine } from './format';

type Change = 'grant' | 'revoke' | 'suspend' | 'unsuspend' | 'delete';

const SHEETS: Record<
  Change,
  {
    title: (u: AdminUser) => string;
    body: (u: AdminUser) => string;
    confirm: string;
    done: (u: AdminUser) => string;
  }
> = {
  grant: {
    title: (u) => `Make ${u.email} an admin?`,
    body: (u) =>
      `${u.email} will see Admin the next time the app opens: outlets, runs, every user’s email and these controls.`,
    confirm: 'Make admin',
    done: (u) => `${u.email} is an admin.`,
  },
  revoke: {
    title: (u) => `Remove admin from ${u.email}?`,
    body: (u) => `${u.email} loses every admin screen and action straight away.`,
    confirm: 'Remove admin',
    done: (u) => `${u.email} is no longer an admin.`,
  },
  suspend: {
    title: (u) => `Suspend ${u.email}?`,
    body: (u) =>
      `${u.email} is signed out and can’t sign in or use the app until unsuspended. Nothing they have is deleted.`,
    confirm: 'Suspend',
    done: (u) => `${u.email} is suspended.`,
  },
  unsuspend: {
    title: (u) => `Unsuspend ${u.email}?`,
    body: (u) => `${u.email} can sign in again, with everything as before.`,
    confirm: 'Unsuspend',
    done: (u) => `${u.email} can sign in again.`,
  },
  delete: {
    title: (u) => `Delete ${u.email}?`,
    body: (u) =>
      `This deletes ${u.email} and everything that is theirs: stored newsletters, senders, the Gmail connection, followed outlets, reading state, shared links and outlet requests. It can’t be undone. To keep their data, suspend them instead.`,
    confirm: 'Delete account',
    done: (u) => `${u.email} is deleted.`,
  },
};

/** Account facts only (spec 078 clarify): roles for the owner, suspend and delete for readers. */
export function UsersTab({ app, store }: { app: ReadyState; store: AdminStore }) {
  const [open, setOpen] = useState<{ change: Change; user: AdminUser } | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { users } = store;
  const now = new Date();

  const run = async ({ change, user }: { change: Change; user: AdminUser }, typed: string) => {
    const api = app.adminApi;
    setBusy(true);
    setProblem(null);
    try {
      if (change === 'grant' || change === 'revoke')
        await api.setAdmin(user.id, change === 'grant');
      if (change === 'suspend') await api.suspend(user.id);
      if (change === 'unsuspend') await api.unsuspend(user.id);
      if (change === 'delete') await api.deleteUser(user.id, typed);
      store.say(SHEETS[change].done(user));
      setOpen(null);
      setMenuFor(null);
      await store.loadUsers();
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const ask = (change: Change, user: AdminUser) => {
    setProblem(null);
    setOpen({ change, user });
  };

  let body;
  if (users === null) body = <FeedSkeleton />;
  else if (users === 'error') body = <Failed what="users" onRetry={() => void store.loadUsers()} />;
  else {
    const admins = users.filter((u) => u.admin).length;
    body = (
      <section aria-labelledby="nr-admin-users">
        <h2 className="nr-label nr-admin__rule" id="nr-admin-users">
          {users.length} {users.length === 1 ? 'account' : 'accounts'} · {admins}{' '}
          {admins === 1 ? 'admin' : 'admins'}
        </h2>
        {users.map((user) => {
          const you = user.email === app.reader.signedInAs;
          const mark = user.owner
            ? 'Owner'
            : user.admin
              ? 'Admin'
              : user.suspendedAt
                ? `Suspended ${shortDate(user.suspendedAt)}`
                : null;
          // Make admin goes last (spec 099); who may do what is unchanged from spec 078.
          const actions: { change: Change; label: string }[] = [];
          if (!user.owner && app.owner && user.admin)
            actions.push({ change: 'revoke', label: 'Remove admin' });
          if (!user.admin) {
            actions.push(
              user.suspendedAt
                ? { change: 'unsuspend', label: 'Unsuspend' }
                : { change: 'suspend', label: 'Suspend' },
              { change: 'delete', label: 'Delete…' },
            );
            if (app.owner && !user.suspendedAt)
              actions.push({ change: 'grant', label: 'Make admin' });
          }
          return (
            <div key={user.id} className="nr-admin-account" role="group" aria-label={user.email}>
              <p className="nr-admin-account__head">
                <span className="nr-admin-row__name">
                  {user.email}
                  {you ? <span className="nr-admin-row__meta"> (you)</span> : null}
                </span>
                {mark ? <span className="nr-admin-flag nr-admin-flag--plain">{mark}</span> : null}
                {actions.length > 0 ? (
                  <ActionMenu
                    label={`More for ${user.email}`}
                    open={menuFor === user.id}
                    onOpenChange={(next) => setMenuFor(next ? user.id : null)}
                    items={actions.map((a) => ({
                      label: a.label,
                      onSelect: () => ask(a.change, user),
                    }))}
                  />
                ) : null}
              </p>
              <p className="nr-admin-row__meta">{userLine(user, now)}</p>
            </div>
          );
        })}
      </section>
    );
  }

  const sheet = open ? SHEETS[open.change] : null;
  return (
    <>
      <p className="nr-page__intro">
        Everyone with an account, and the people you invited. Nothing a reader reads or receives is
        shown here.
        {app.owner ? '' : ' Only the owner can make someone an admin or remove the role.'}
      </p>
      <Invitations app={app} store={store} />
      {body}
      {open && sheet ? (
        <ConfirmSheet
          title={sheet.title(open.user)}
          confirmLabel={sheet.confirm}
          typed={
            open.change === 'delete'
              ? { label: `Type ${open.user.email} to confirm`, expected: open.user.email }
              : undefined
          }
          busy={busy}
          problem={problem}
          onConfirm={(typed) => void run(open, typed)}
          onCancel={() => setOpen(null)}
        >
          {sheet.body(open.user)}
        </ConfirmSheet>
      ) : null}
    </>
  );
}
