import type { SupabaseClient } from '@supabase/supabase-js';

/** An invitation as administrators see it (spec 096). */
export interface AdminInvitation {
  id: string;
  email: string;
  invitedByEmail: string | null;
  invitedAt: string;
  expiresAt: string;
  lastSentAt: string | null;
  sendFailed: boolean;
  acceptedAt: string | null;
  state: 'waiting' | 'expired' | 'accepted';
}

/** What inviting or resending did: the invitation is saved either way; the email may not have gone. */
export interface InviteOutcome {
  email: string;
  sent: boolean;
  /** Why the email didn't go, when it didn't. */
  reason?: 'limit' | 'unavailable';
}

/** The admin calls for invitations and the invite-only switch. */
export interface InvitationsApi {
  invitations(): Promise<AdminInvitation[]>;
  invite(email: string): Promise<InviteOutcome>;
  resendInvitation(id: string): Promise<InviteOutcome>;
  cancelInvitation(id: string): Promise<void>;
  signupSettings(): Promise<{ inviteOnly: boolean }>;
  setInviteOnly(on: boolean): Promise<void>;
}

/** An invitation call was refused or failed; the message is for the administrator. */
export class InvitationError extends Error {}

/** Plain words for a refusal from the invitations function or the database. */
export function explainInvitation(code: string, email = ''): string {
  const who = email.trim().toLowerCase() || 'That address';
  switch (code) {
    case 'bad_email':
      return 'Enter a full email address, like name@example.com.';
    case 'has_account':
      return `${who} already has an account. Nothing was sent.`;
    case 'already_invited':
      return `${who} already has an invitation. Use Resend on it instead.`;
    case 'not_found':
      return 'That invitation is no longer open. Nothing was sent.';
    case 'admin':
      return 'Only an administrator can do that.';
    case 'owner':
      return 'Only the owner can turn invite-only on or off.';
    case 'signed-out':
      return 'You were signed out. Sign in again and retry.';
    default:
      return 'Could not reach the server. Nothing changed. Try again.';
  }
}

/** What the admin sees after an invitation email went out, or didn't. */
export function sentLine({ email, sent, reason }: InviteOutcome): string {
  if (sent) return `Invitation sent to ${email}.`;
  if (reason === 'limit') {
    return `Too many emails were sent in the last hour. The invitation for ${email} is saved; Resend it later.`;
  }
  return `Couldn’t reach the email service. The invitation for ${email} is saved; Resend it.`;
}

const FUNCTION = 'invitations';

async function refusalOf(error: unknown): Promise<string> {
  const context = (error as { context?: Response }).context;
  if (context && typeof context.status === 'number') {
    if (context.status === 401) return 'signed-out';
    const body = (await context.json().catch(() => null)) as { error?: unknown } | null;
    if (typeof body?.error === 'string') return body.error;
  }
  return 'unavailable';
}

export function supabaseInvitationsApi(client: SupabaseClient): InvitationsApi {
  const send = async (body: Record<string, unknown>, email: string): Promise<InviteOutcome> => {
    let result;
    try {
      result = await client.functions.invoke(FUNCTION, { body });
    } catch {
      throw new InvitationError(explainInvitation('unavailable'));
    }
    if (result.error) {
      throw new InvitationError(explainInvitation(await refusalOf(result.error), email));
    }
    const data = (result.data ?? {}) as {
      invitation?: { email?: string };
      sent?: boolean;
      reason?: InviteOutcome['reason'];
    };
    const address = data.invitation?.email ?? email.trim().toLowerCase();
    return data.sent === true
      ? { email: address, sent: true }
      : { email: address, sent: false, reason: data.reason ?? 'unavailable' };
  };
  const call = async <T>(fn: string, args?: Record<string, unknown>): Promise<T> => {
    let result;
    try {
      result = await client.rpc(fn, args);
    } catch {
      throw new InvitationError(explainInvitation('unavailable'));
    }
    if (result.error) {
      const { code, hint } = result.error as { code?: string; hint?: string | null };
      throw new InvitationError(
        explainInvitation(hint ?? (code === '42501' ? 'admin' : 'unavailable')),
      );
    }
    return result.data as T;
  };
  return {
    invitations: async () =>
      ((await call<Record<string, unknown>[] | null>('admin_invitations')) ?? []).map((r) => ({
        id: r.id as string,
        email: r.email as string,
        invitedByEmail: (r.invited_by_email as string | null) ?? null,
        invitedAt: r.invited_at as string,
        expiresAt: r.expires_at as string,
        lastSentAt: (r.last_sent_at as string | null) ?? null,
        sendFailed: r.send_failed === true,
        acceptedAt: (r.accepted_at as string | null) ?? null,
        state: r.state as AdminInvitation['state'],
      })),
    invite: (email) => send({ action: 'invite', email }, email),
    resendInvitation: (id) => send({ action: 'resend', id }, ''),
    cancelInvitation: (id) => call<void>('admin_cancel_invitation', { p_id: id }),
    signupSettings: async () => {
      const rows = (await call<{ invite_only: boolean }[] | null>('admin_signup_settings')) ?? [];
      return { inviteOnly: rows[0]?.invite_only !== false };
    },
    setInviteOnly: (on) => call<void>('admin_set_invite_only', { p_on: on }),
  };
}

const DAY = 86_400_000;

/**
 * The sample invitations (spec 096 mockups) for the demo app and tests: waiting, a failed send,
 * expired, and two accepted. `known` is the accounts' addresses, so inviting one is refused.
 */
export function demoInvitationsApi(
  now: Date,
  me: string,
  known: () => string[],
  owner = true,
): InvitationsApi {
  const at = (days: number) => new Date(now.getTime() - days * DAY).toISOString();
  const later = (days: number) => new Date(now.getTime() + days * DAY).toISOString();
  let inviteOnly = true;
  let next = 1;
  const list: AdminInvitation[] = [
    ['maya@example.com', 0.05, false, null],
    ['sam.lee@example.com', 0.1, true, null],
    ['old.friend@example.com', 38, false, null],
    ['jo@example.com', 2, false, 1],
    ['ana@example.com', 5, false, 4],
  ].map(([email, ago, failed, accepted]) => {
    const sentDaysAgo = ago as number;
    const expires = new Date(now.getTime() + (30 - sentDaysAgo) * DAY).toISOString();
    return {
      id: `demo-invitation-${next++}`,
      email: email as string,
      invitedByEmail: me,
      invitedAt: at(sentDaysAgo),
      expiresAt: expires,
      lastSentAt: failed ? null : at(sentDaysAgo),
      sendFailed: failed as boolean,
      acceptedAt: accepted === null ? null : at(accepted as number),
      state: accepted !== null ? 'accepted' : sentDaysAgo > 30 ? 'expired' : 'waiting',
    };
  });
  const refuse = (code: string, email = ''): never => {
    throw new InvitationError(explainInvitation(code, email));
  };
  const open = (id: string) =>
    list.find((i) => i.id === id && i.state !== 'accepted') ?? refuse('not_found');
  const refresh = (i: AdminInvitation): InviteOutcome => {
    i.expiresAt = later(30);
    i.lastSentAt = now.toISOString();
    i.sendFailed = false;
    i.state = 'waiting';
    return { email: i.email, sent: true };
  };
  return {
    invitations: async () => list.map((i) => ({ ...i })),
    async invite(raw) {
      const email = raw.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) refuse('bad_email');
      if (known().some((k) => k.toLowerCase() === email)) refuse('has_account', email);
      const found = list.find((i) => i.email === email && i.state !== 'accepted');
      if (found && found.state === 'waiting') refuse('already_invited', email);
      if (found) return refresh(found);
      // The sample email service is "down" for this one address, to show a failed send.
      const fails = email.startsWith('bounce@');
      const created: AdminInvitation = {
        id: `demo-invitation-${next++}`,
        email,
        invitedByEmail: me,
        invitedAt: now.toISOString(),
        expiresAt: later(30),
        lastSentAt: fails ? null : now.toISOString(),
        sendFailed: fails,
        acceptedAt: null,
        state: 'waiting',
      };
      list.unshift(created);
      return fails ? { email, sent: false, reason: 'unavailable' } : { email, sent: true };
    },
    resendInvitation: async (id) => refresh(open(id)),
    async cancelInvitation(id) {
      list.splice(list.indexOf(open(id)), 1);
    },
    signupSettings: async () => ({ inviteOnly }),
    async setInviteOnly(on) {
      if (!owner) refuse('owner');
      inviteOnly = on;
    },
  };
}
