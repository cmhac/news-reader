/**
 * The invitation email (spec 096, contracts/edge-function.md). It names the app, the invited
 * address and the expiry date, and has one button to the sign-in page with the address filled in.
 * It never carries a sign-in link or code.
 */

export const FROM = 'News reader <no-reply@news-reader.chrishacker.io>';
export const SUBJECT = 'You’re invited to News reader';

export interface Email {
  subject: string;
  html: string;
  text: string;
}

const escape = (value: string): string => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** "Jan 16, 2027", in UTC so every reader of the email sees the same day. */
export function day(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function signInLink(appUrl: string, address: string): string {
  return `${appUrl.replace(/\/+$/, '')}/sign-in?invite=${encodeURIComponent(address)}`;
}

export function invitationEmail(address: string, expiresAt: string, appUrl: string): Email {
  const link = signInLink(appUrl, address);
  const until = day(expiresAt);
  const html = [
    '<h2>You’re invited to News reader</h2>',
    '<p>News reader puts the news outlets and the newsletters you follow in one quiet feed, newest first. Someone who runs it invited you to join.</p>',
    `<p><a href="${escape(link)}" style="display: inline-block; padding: 10px 18px; background: #111511; color: #ffffff; text-decoration: none; font-weight: 600">Accept invitation</a></p>`,
    `<p>The button opens the sign-in page. Sign in with <strong>${escape(address)}</strong>, by email or with the Google account for that address. This invitation works until ${escape(until)}.</p>`,
    '<p style="color: #5b5f5a">If you weren’t expecting this, you can ignore it; no account is made unless you sign in.</p>',
  ].join('\n');
  const text = [
    'You’re invited to News reader',
    '',
    'News reader puts the news outlets and the newsletters you follow in one quiet feed, newest first. Someone who runs it invited you to join.',
    '',
    `Accept invitation: ${link}`,
    '',
    `The link opens the sign-in page. Sign in with ${address}, by email or with the Google account for that address. This invitation works until ${until}.`,
    '',
    'If you weren’t expecting this, you can ignore it; no account is made unless you sign in.',
  ].join('\n');
  return { subject: SUBJECT, html, text };
}
