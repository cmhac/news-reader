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
    `<p>Someone who runs News reader invited <strong>${escape(address)}</strong> to join. News reader puts the news and your email newsletters in one calm feed.</p>`,
    `<p><a href="${escape(link)}" style="display: inline-block; padding: 10px 18px; border-radius: 6px; background: #1d4ed8; color: #ffffff; text-decoration: none; font-weight: 600">Join News reader</a></p>`,
    `<p>Sign up with this address, by email or with the Google account for it. The invitation works until ${escape(until)}.</p>`,
    '<p>If you weren’t expecting this, you can ignore it.</p>',
  ].join('\n');
  const text = [
    'You’re invited to News reader',
    '',
    `Someone who runs News reader invited ${address} to join. News reader puts the news and your email newsletters in one calm feed.`,
    '',
    `Join: ${link}`,
    '',
    `Sign up with this address, by email or with the Google account for it. The invitation works until ${until}.`,
    '',
    'If you weren’t expecting this, you can ignore it.',
  ].join('\n');
  return { subject: SUBJECT, html, text };
}
