import type { ParsedMessage } from './parse';

/**
 * A newsletter's stored body and item fields, as the Gmail worker's build.py makes them (spec 089
 * research R4). Lengths count characters (code points), as Python does.
 */

export const NO_SUBJECT = '(no subject)';
export const MAX_HTML_BYTES = 2 * 1024 * 1024;
export const TOO_LARGE_NOTE = '<p>This email is too large to show here.';

export const gmailLink = (gmailId: string): string =>
  `https://mail.google.com/mail/u/0/#all/${gmailId}`;

/** Python's html.escape with quote=True. */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

export function tooLargeHtml(gmailId: string): string {
  return `${TOO_LARGE_NOTE} <a href="${escapeHtml(gmailLink(gmailId))}">Open it in Gmail</a>.</p>`;
}

export function bodyHtml(message: ParsedMessage, maxBytes: number = MAX_HTML_BYTES): string {
  let html: string;
  if (message.html !== null) {
    html = message.html;
  } else {
    const paragraphs = message.text
      .replace(/\r\n/g, '\n')
      .split('\n\n')
      .filter((p) => p.trim());
    html = paragraphs.map((p) => `<p>${escapeHtml(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');
    html = html || '<p></p>';
  }
  if (new TextEncoder().encode(html).length > maxBytes) return tooLargeHtml(message.id);
  return html;
}

export function titleOf(subject: string): string {
  return Array.from(subject).slice(0, 3000).join('') || NO_SUBJECT;
}
