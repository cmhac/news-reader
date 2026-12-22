/**
 * Invite-only sign-up (spec 096) on the reader's side: the server refuses a new account with the
 * message `invite_only:<address>`; this turns that into the words the sign-in page shows, and
 * keeps the invited address from the invitation email across the trip to Google.
 */

const MARKER = /invite_only:([^\s&#]*)/;
/** The address the invitation email's button filled in, kept for this tab only. */
const INVITE_KEY = 'invite-for';
/** The reader's own address while they connect Gmail (the refusal is about Gmail then). */
const GMAIL_KEY = 'gmail-for';

/** The refused address in a server message, '' when it had none, or null when not a refusal. */
export function refusedAddress(text: string | null | undefined): string | null {
  const found = MARKER.exec(decodeURIComponent((text ?? '').replace(/\+/g, ' ')));
  return found ? String(found[1]).toLowerCase() : null;
}

const clean = (address: string) => address.trim().toLowerCase();

export function rememberInvite(address: string): void {
  window.sessionStorage.setItem(INVITE_KEY, clean(address));
}

export function invitedAddress(): string | null {
  return window.sessionStorage.getItem(INVITE_KEY);
}

export function rememberGmailFor(address: string): void {
  window.sessionStorage.setItem(GMAIL_KEY, clean(address));
}

/** Reads and clears the reader's own address kept while connecting Gmail. */
export function takeGmailFor(): string | null {
  const had = window.sessionStorage.getItem(GMAIL_KEY);
  window.sessionStorage.removeItem(GMAIL_KEY);
  return had;
}

/** The sign-in page's notice for a refused new account (research R6). */
export function inviteOnlyNotice(refused: string, invited: string | null, google: boolean): string {
  if (invited && refused && invited !== refused && !google) {
    return `Your invitation is for ${invited}, not ${refused}. Use the invited address to sign in.`;
  }
  if (invited && refused && invited !== refused) {
    return `Your invitation is for ${invited}, but you chose ${refused}. Continue with Google again and choose the invited address, or sign in by email.`;
  }
  if (invited) {
    return `Your invitation for ${invited} was cancelled or has expired. Ask the person who invited you for a new one.`;
  }
  const who = refused ? (google ? `the Google account ${refused}` : refused) : 'that account';
  return `News reader is invite-only, and there’s no invitation for ${who}. Ask someone who uses it to invite you.`;
}

/** Settings' notice when the Gmail account picked isn't the reader's own (FR-012). */
export function notOwnGmail(expected: string, picked: string): string {
  return `You chose ${picked}. Connect ${expected} instead, the address you sign in with. Nothing from ${picked} was kept.`;
}

/** First-run setup's version, after its bold "Gmail has to be …" title: the step can be skipped. */
export function notOwnGmailInSetup(expected: string, picked: string): string {
  return `You chose ${picked}. Connect ${expected}, or skip this step.`;
}

/** A sign-in notice from this file starts with one of these: shown bold, as in the mockups. */
export const isInviteNotice = (text: string): boolean =>
  text.startsWith('News reader is invite-only') || text.startsWith('Your invitation');
