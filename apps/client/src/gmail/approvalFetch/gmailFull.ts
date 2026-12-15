import { call, GMAIL_API, type IdPage, PAGE_SIZE } from '../firstPass/gmailRest';
import type { GmailFullMessage } from './parse';

/**
 * The Gmail calls a quick fetch makes (spec 089 research R7), with the short-lived read-only token
 * the server handed out. The token goes only in these requests' Authorization header.
 */

/** Quota units per call (Gmail quota reference, read Dec 15 2026). */
export const LIST_UNITS = 5;
export const FULL_UNITS = 60;
export const ATTACHMENT_UNITS = 20;

export interface GmailFull {
  listIds(query: string, pageToken: string | null, signal?: AbortSignal): Promise<IdPage>;
  getFull(id: string, signal?: AbortSignal): Promise<GmailFullMessage>;
  getAttachment(messageId: string, attachmentId: string, signal?: AbortSignal): Promise<string>;
}

export function gmailFull(token: string, fetcher: typeof fetch = fetch): GmailFull {
  return {
    async listIds(query, pageToken, signal) {
      const params = new URLSearchParams({ q: query, maxResults: String(PAGE_SIZE) });
      if (pageToken) params.set('pageToken', pageToken);
      const body = (await call(fetcher, token, `${GMAIL_API}/messages?${params}`, signal)) as {
        messages?: { id: string }[];
        nextPageToken?: string;
      };
      return { ids: (body.messages ?? []).map((m) => m.id), next: body.nextPageToken ?? null };
    },
    async getFull(id, signal) {
      return (await call(
        fetcher,
        token,
        `${GMAIL_API}/messages/${encodeURIComponent(id)}?format=full`,
        signal,
      )) as GmailFullMessage;
    },
    async getAttachment(messageId, attachmentId, signal) {
      const body = (await call(
        fetcher,
        token,
        `${GMAIL_API}/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(attachmentId)}`,
        signal,
      )) as { data?: string };
      return body.data ?? '';
    },
  };
}
