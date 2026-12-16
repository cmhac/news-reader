import { detect, type Detection, type HeaderMessage } from '../firstPass/detect';

/**
 * All five of the Gmail worker's newsletter rules (detect.py): the first pass's header rules 1 to 4,
 * then rule 5, body markers, which needs the email's body (spec 089).
 */

export const BODY_MARKERS = [
  'newsletter',
  'view in browser',
  'view this email in your browser',
  'view online',
  'read online',
];

/** Visible text of an HTML body, scripts and styles left out, whitespace collapsed. */
export function htmlToText(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  for (const el of Array.from(doc.querySelectorAll('script, style'))) el.remove();
  return String(doc.documentElement.textContent).split(/\s+/).filter(Boolean).join(' ');
}

export function detectWithBody(
  message: HeaderMessage & { text: string; html: string | null },
): Detection {
  const byHeaders = detect(message);
  if (byHeaders.isCandidate) return byHeaders;
  const body = `${message.text} ${message.html ? htmlToText(message.html) : ''}`.toLowerCase();
  if (BODY_MARKERS.some((marker) => body.includes(marker))) {
    return { isCandidate: true, detectedAs: 'keyword', rule: 5 };
  }
  return byHeaders;
}
