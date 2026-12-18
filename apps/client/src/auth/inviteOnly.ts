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
    return `Your invitation is for ${invited}. There’s no invitation for ${refused}, so no account was made and no email was sent. Use ${invited} instead.`;
  }
  if (invited && refused && invited !== refused) {
    return `Your invitation is for ${invited}. You picked the Google account ${refused}, so no account was made. Continue with Google again and choose ${invited}, or use the sign-in email.`;
  }
  if (invited) {
    return `News reader is invite-only for now. The invitation for ${invited} was cancelled or has expired. Ask the person who invited you to send a new one.`;
  }
  const who = refused ? (google ? `the Google account ${refused}` : refused) : 'that account';
  const what = google ? 'no account was made' : 'no account was made and no email was sent';
  return `News reader is invite-only for now. There’s no invitation for ${who}, so ${what}. If someone told you about the app, ask them to invite you.`;
}

/** Settings' notice when the Gmail account picked isn't the reader's own (FR-012). */
export function notOwnGmail(expected: string, picked: string): string {
  return `Gmail has to be ${expected}. You picked ${picked}. The app connects only the Gmail account with your own address. Nothing from ${picked} was kept.`;
}

/** First-run setup's version, after its bold "Gmail has to be …" title: the step can be skipped. */
export function notOwnGmailInSetup(expected: string, picked: string): string {
  return `You picked ${picked}. Connect the Gmail account for ${expected}, or skip this step for now.`;
}

/** A sign-in notice from this file starts with one of these: shown bold, as in the mockups. */
export const isInviteNotice = (text: string): boolean =>
  text.startsWith('News reader is invite-only') || text.startsWith('Your invitation is for');
