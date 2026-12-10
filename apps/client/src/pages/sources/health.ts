import type { Evidence } from '../../data/bluesky';
import type { Account } from '../../data/catalogueApi';

/** Failures in a row before Sources shows a problem line (research R6). */
export const PROBLEM_FAILURES = 3;

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** "2:40 PM" today, "Dec 9, 2:40 PM" on another day. */
export function when(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  if (sameDay(date, now)) return time;
  return `${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${time}`;
}

export const PROOF: Record<Evidence, string> = {
  domain_handle: 'handle on the outlet’s domain',
  bluesky_verified: 'verified by Bluesky',
  unverified: 'none (added as unverified)',
};

/** The one-line reading health under an account's handle. */
export function healthLine(account: Account, now: Date = new Date()): string {
  const item = account.lastItemAt ? `last item ${when(account.lastItemAt, now)}` : 'no items yet';
  if (!account.active) return `Paused · ${item}`;
  if (!account.lastSuccessAt) return 'Not read yet';
  return `Read ${when(account.lastSuccessAt, now)} · ${item}`;
}

export const failing = (account: Account): boolean =>
  account.active && account.consecutiveFailures >= PROBLEM_FAILURES;

export const needsLook = (account: Account): boolean =>
  failing(account) || account.handleMismatchSince !== null;

/** The problem line for repeated failures, or null. */
export function failureLine(account: Account, now: Date = new Date()): string | null {
  if (!failing(account)) return null;
  const since = account.lastSuccessAt ? ` since ${when(account.lastSuccessAt, now)}` : '';
  return `${account.consecutiveFailures} reads in a row failed${since}. The next pass tries again.`;
}
