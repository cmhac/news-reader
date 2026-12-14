import type { SupabaseClient } from '@supabase/supabase-js';
import { shellKind, type ShellKind } from '../native/appLink';
import type { FeedApi } from './feedApi';

/** One newsletter as the public page shows it (spec 057), already cleaned on the server. */
export interface SharedNewsletter {
  senderName: string;
  subject: string;
  sentAt: string | null;
  html: string;
}

/** Public newsletter links (spec 057, contracts/database.md). */
export interface ShareApi {
  /** The newsletter's live link token, or null when it is not shared. */
  link(itemId: string): Promise<string | null>;
  /** Makes the newsletter's link, or returns the live one. */
  create(itemId: string): Promise<string>;
  /** Turns the link off; the old address never works again. */
  remove(itemId: string): Promise<void>;
  /** The public read path: the cleaned newsletter, or null when the link is not live. */
  shared(token: string): Promise<SharedNewsletter | null>;
}

/** The web app's address, for links made in the phone and desktop shells (research R5). */
export const WEB_APP_URL = 'https://news-reader-dev.vercel.app';

/** The address to share: this site on the web, the web app from the shells. */
export function shareUrl(
  token: string,
  kind: ShellKind = shellKind(),
  origin: string = window.location.origin,
): string {
  return `${kind === 'browser' ? origin : WEB_APP_URL}/shared/${token}`;
}

const TOKEN = /^[0-9a-f]{64}$/;

interface SharedRow {
  sender_name: string | null;
  subject: string | null;
  sent_at: string | null;
  html: string | null;
}

export function supabaseShareApi(client: SupabaseClient): ShareApi {
  return {
    async link(itemId) {
      const { data, error } = await client
        .from('newsletter_shares')
        .select('token')
        .eq('item_id', itemId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data as { token: string } | null)?.token ?? null;
    },
    async create(itemId) {
      const { data, error } = await client.rpc('share_newsletter', { p_item_id: itemId });
      if (error || typeof data !== 'string') throw new Error(error?.message ?? 'No link');
      return data;
    },
    async remove(itemId) {
      const { error } = await client.from('newsletter_shares').delete().eq('item_id', itemId);
      if (error) throw new Error(error.message);
    },
    async shared(token) {
      if (!TOKEN.test(token)) return null;
      const { data, error } = await client.rpc('shared_newsletter', { p_token: token });
      if (error) throw new Error(error.message);
      const row = (data as SharedRow[] | null)?.[0];
      if (!row?.html) return null;
      return {
        senderName: row.sender_name ?? 'Newsletter',
        subject: row.subject ?? '',
        sentAt: row.sent_at,
        html: row.html,
      };
    },
  };
}

/** A shared sample newsletter in the sample app, so the public page can be opened and recorded. */
export const DEMO_SHARED_TOKEN = '0123456789abcdef'.repeat(4);
const DEMO_SHARED_ITEM = 'demo-letter-1';

const randomToken = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');

/** The sample app's links, in memory only: nothing reaches a server (FR-031). */
export function demoShareApi(feed: Pick<FeedApi, 'entry' | 'newsletterBody'>): ShareApi {
  const tokens = new Map<string, string>([[DEMO_SHARED_ITEM, DEMO_SHARED_TOKEN]]);
  const itemOf = (token: string) => [...tokens].find(([, t]) => t === token)?.[0];
  return {
    async link(itemId) {
      return tokens.get(itemId) ?? null;
    },
    async create(itemId) {
      const live = tokens.get(itemId);
      if (live) return live;
      const token = randomToken();
      tokens.set(itemId, token);
      return token;
    },
    async remove(itemId) {
      tokens.delete(itemId);
    },
    async shared(token) {
      const itemId = itemOf(token);
      if (!itemId) return null;
      const [entry, html] = await Promise.all([feed.entry(itemId), feed.newsletterBody(itemId)]);
      if (!entry || !html) return null;
      return {
        senderName: entry.source_name,
        subject: entry.item.title,
        sentAt: entry.feed_time,
        html,
      };
    },
  };
}
