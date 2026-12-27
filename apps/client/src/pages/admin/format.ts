import type { AdminAccount, AdminOutlet, AdminUser, Run } from '../../data/adminApi';
import type { Evidence } from '../../data/bluesky';
import type { AdminInvitation } from '../../data/invitations';
import { when } from '../sources/when';
import { mostlySkipped } from './skipped';

/** Reads in a row that make an account need a look (spec 078 FR-012). */
export const FAILING_AFTER = 3;

export const PROOF: Record<Evidence, string> = {
  domain_handle: 'handle on the outlet’s domain',
  bluesky_verified: 'verified by Bluesky',
  unverified: 'unverified',
};

/** The one reason that doesn't stop reading, so the outlet's row keeps its normal line. */
const SKIPPED = 'Most stories skipped';

/** Why an outlet needs a look, or null when it reads normally. Paused outlets need none. */
export function attention(outlet: AdminOutlet, accounts: AdminAccount[]): string | null {
  if (!outlet.active) return null;
  const live = accounts.filter((a) => a.active);
  const moved = live.find((a) => a.handleMovedSince);
  if (moved) return 'Handle moved';
  const failing = live.reduce((most, a) => Math.max(most, a.failures), 0);
  if (failing >= FAILING_AFTER) return `${failing} reads failed in a row`;
  if (live.length === 0) return 'Not read: no active account';
  if (live.some(mostlySkipped)) return SKIPPED;
  return null;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const latest = (values: (string | null)[]) =>
  values
    .filter((v): v is string => v !== null)
    .sort()
    .at(-1) ?? null;

/** The outlet row's second line. */
export function outletLine(
  outlet: AdminOutlet,
  accounts: AdminAccount[],
  now: Date = new Date(),
): string {
  const count = accounts.length === 0 ? 'No accounts' : plural(accounts.length, 'account');
  if (!outlet.active) return `${count} · paused`;
  const read = latest(accounts.map((a) => a.lastSuccessAt));
  const story = latest(accounts.map((a) => a.lastItemAt));
  const parts = [count];
  const problem = attention(outlet, accounts);
  if (problem && problem !== SKIPPED) {
    if (read) parts.push(`last good read ${when(read, now)}`);
  } else {
    if (read) parts.push(`read ${when(read, now)}`);
    if (story) parts.push(`last story ${when(story, now)}`);
  }
  return parts.join(' · ');
}

/** The account card's reading line. */
export function accountLine(account: AdminAccount, now: Date = new Date()): string {
  const parts = [
    account.lastSuccessAt ? `Last good read ${when(account.lastSuccessAt, now)}` : 'Not read yet',
  ];
  if (account.lastItemAt) parts.push(`last story ${when(account.lastItemAt, now)}`);
  if (account.failures > 0) parts.push(`${account.failures} failed in a row`);
  return parts.join(' · ');
}

/** What an outlet's State row says. */
export function outletState(outlet: AdminOutlet, accounts: AdminAccount[]): string {
  if (!outlet.active) return 'Paused: not read';
  if (!accounts.some((a) => a.active)) return 'Not read: no active account';
  if (accounts.some((a) => a.active && a.handleMovedSince)) return 'Not read: handle moved';
  return 'Read every 10 minutes';
}

/** "38 s" or "1 min 12 s"; null while the pass runs. */
export function duration(run: Pick<Run, 'startedAt' | 'finishedAt'>): string | null {
  if (!run.finishedAt) return null;
  const s = Math.max(
    0,
    Math.round((Date.parse(run.finishedAt) - Date.parse(run.startedAt)) / 1000),
  );
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
}

export const SERVICE: Record<string, string> = {
  news: 'News · Bluesky',
  gmail: 'Newsletters · Gmail',
  bluesky: 'Bluesky follows',
  admin: 'Admin',
  alerts: 'Alerts',
  topics: 'Topics',
};

export const serviceName = (service: string) => SERVICE[service] ?? service;

/** The pass row's counts line. */
export function runCounts(run: Run): string {
  if (run.errorSummary && run.status === 'error') return run.errorSummary;
  return run.service === 'gmail'
    ? `${plural(run.itemsSeen, 'email')} seen · ${plural(run.itemsWritten, 'newsletter')} stored`
    : `${plural(run.itemsSeen, 'post')} seen · ${plural(run.itemsWritten, 'story', 'stories')} written`;
}

/** What is wrong with a pass, if anything. */
export function runProblem(run: Run): string | null {
  if (run.status === 'running') return 'Running';
  if (run.status === 'error') return 'Didn’t finish';
  if (run.failingAccounts > 0) {
    return `${plural(run.failingAccounts, 'account')} failed`;
  }
  return null;
}

const DAY = 86_400_000;

/** "Today", "Yesterday" or "Dec 12". */
export function dayLabel(iso: string, now: Date = new Date()): string {
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((start(now) - start(new Date(iso))) / DAY);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Within the last 7 days (the Runs list's first page). */
export const recent = (iso: string, now: Date = new Date()) =>
  now.getTime() - Date.parse(iso) <= 7 * DAY;

export const TRIAGE: Record<string, string> = {
  new: 'New',
  fix_open: 'Fix open',
  fixed: 'Fixed',
  ignored: 'Ignored',
};

export const triageLabel = (status: string) => TRIAGE[status] ?? status;

/** The user row's facts line: account facts only. */
export function userLine(user: AdminUser, now: Date = new Date()): string {
  const joined = new Date(user.joinedAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  const signIn = user.lastSignInAt
    ? `last sign-in ${/^\d/.test(when(user.lastSignInAt, now)) ? 'today ' : ''}${when(user.lastSignInAt, now)}`
    : 'never signed in';
  return [
    `Joined ${joined}`,
    signIn,
    plural(user.outletsFollowed, 'outlet'),
    user.gmail ? 'Gmail connected' : 'Gmail not connected',
  ].join(' · ');
}

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** An invitation's facts line (spec 096): who invited and when, whether the email went, and
 * until when it works. `me` is the signed-in admin's address. */
export function invitationLine(
  invitation: AdminInvitation,
  me: string | null,
  now: Date = new Date(),
): string {
  if (invitation.acceptedAt) return `Accepted ${shortDate(invitation.acceptedAt)}`;
  const by =
    invitation.invitedByEmail === null
      ? 'an admin who has left'
      : invitation.invitedByEmail === me
        ? 'you'
        : invitation.invitedByEmail;
  const sent = when(invitation.invitedAt, now);
  const at = /^\d/.test(sent) ? `today ${sent}` : shortDate(invitation.invitedAt);
  const parts = [`Invited by ${by} ${at}`];
  if (invitation.state === 'expired') {
    parts.push(`expired ${shortDate(invitation.expiresAt)}`);
    return parts.join(' · ');
  }
  if (invitation.lastSentAt && !invitation.sendFailed) parts.push('email sent');
  parts.push(`works until ${shortDate(invitation.expiresAt)}`);
  return parts.join(' · ');
}
