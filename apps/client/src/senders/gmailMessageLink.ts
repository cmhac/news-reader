import { shellKind, type ShellKind } from '../native/appLink';
import { onComputer } from '../native/onComputer';

/**
 * The web address of one Gmail message in the connected account (spec 054 research R1): the All
 * mail view with the Gmail API message id, so it opens the email itself, never a search. authuser
 * picks the connected account when the browser is signed in to several. Null when either is missing.
 */
export function gmailMessageLink(
  messageId: string,
  accountEmail: string | null | undefined,
): string | null {
  const id = messageId.trim();
  const account = accountEmail?.trim();
  if (!id || !account) return null;
  return `https://mail.google.com/mail/?authuser=${encodeURIComponent(account)}#all/${encodeURIComponent(id)}`;
}

/** A touch screen with no mouse: phones, and tablets without one (research R2). */
export function touchOnly(): boolean {
  if (typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(hover: none) and (pointer: coarse)').matches;
}

/**
 * Whether previews show "Open in Gmail" here (clarify Q1 B): computers yes; the phone apps and
 * touch-only browsers no, because Gmail's phone apps open the inbox for a link to one message.
 */
export function showsPreviewLinks(
  kind: ShellKind = shellKind(),
  touch: boolean = touchOnly(),
): boolean {
  return onComputer(kind, touch);
}
