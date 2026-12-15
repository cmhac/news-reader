import { readMetadata, type GmailMetadata, type HeaderMessage } from '../firstPass/detect';

/**
 * A Gmail message read with `format=full`, as the Gmail worker's message.py reads it (spec 089
 * research R4): headers through the first pass's decoding, the first text and HTML bodies, and the
 * pictures sent inside the email. The shared fixture
 * services/gmail/newsletters/tests/fixtures/parse-cases.json keeps this in step with the worker.
 */

export interface GmailPart {
  mimeType?: string;
  filename?: string;
  headers?: { name: string; value: string }[];
  body?: { attachmentId?: string; size?: number; data?: string };
  parts?: GmailPart[];
}

export interface GmailFullMessage extends GmailMetadata {
  payload?: GmailPart;
}

export interface Attachment {
  attachmentId: string | null;
  data: Uint8Array | null;
  contentType: string;
  contentId: string | null;
  size: number;
}

export interface ParsedMessage extends HeaderMessage {
  text: string;
  html: string | null;
  attachments: Attachment[];
}

export function decodeBase64Url(data: string): Uint8Array {
  const plain = data.replace(/-/g, '+').replace(/_/g, '/');
  const padded = plain + '='.repeat((4 - (plain.length % 4)) % 4);
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

function header(part: GmailPart, name: string): string | null {
  const found = (part.headers ?? []).find((h) => h.name.toLowerCase() === name);
  return found ? found.value : null;
}

function charset(part: GmailPart): string {
  for (const h of part.headers ?? []) {
    const value = h.value.toLowerCase();
    if (h.name.toLowerCase() === 'content-type' && value.includes('charset=')) {
      const tail = value.split('charset=')[1] as string;
      return (tail.split(';')[0] as string).trim().replace(/^[ "]+|[ "]+$/g, '');
    }
  }
  return 'utf-8';
}

function textOf(part: GmailPart): string {
  const raw = decodeBase64Url(part.body?.data as string);
  try {
    return new TextDecoder(charset(part)).decode(raw);
  } catch {
    return new TextDecoder('utf-8').decode(raw);
  }
}

function walk(part: GmailPart): GmailPart[] {
  return [part, ...(part.parts ?? []).flatMap(walk)];
}

/** The message, or null when it has no sender address or cannot be read. */
export function parseMessage(raw: GmailFullMessage): ParsedMessage | null {
  const head = readMetadata(raw);
  if (!head || !raw.payload) return null;
  let text = '';
  let html: string | null = null;
  const attachments: Attachment[] = [];
  try {
    for (const part of walk(raw.payload)) {
      const mime = part.mimeType ?? '';
      const body = part.body ?? {};
      const disposition = (header(part, 'content-disposition') ?? '').toLowerCase();
      const contentId = header(part, 'content-id');
      const isAttachment = Boolean(part.filename) || contentId !== null;
      if (mime.startsWith('image/') && (body.attachmentId || body.data)) {
        attachments.push({
          attachmentId: body.attachmentId ?? null,
          data: body.data ? decodeBase64Url(body.data) : null,
          contentType: mime,
          contentId: contentId ? contentId.replace(/^[<> ]+|[<> ]+$/g, '') : null,
          size: Number(body.size ?? 0),
        });
      } else if (
        mime === 'text/plain' &&
        body.data &&
        !text &&
        !disposition.includes('attachment')
      ) {
        text = textOf(part);
      } else if (mime === 'text/html' && body.data && html === null && !isAttachment) {
        html = textOf(part);
      }
    }
  } catch {
    return null;
  }
  return { ...head, text, html, attachments };
}
