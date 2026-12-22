import type { NewsletterSender, SenderStatus } from '@news-reader/contracts';
import type { SupabaseClient } from '@supabase/supabase-js';
import { runApprovalFetch, type ApprovalResult } from '../gmail/approvalFetch/runApprovalFetch';
import { gmailFull } from '../gmail/approvalFetch/gmailFull';
import { supabaseApprovalServer } from '../gmail/approvalFetch/server';
import { supabaseApprovalStore } from '../gmail/approvalFetch/store';
import {
  gmailSearchReader,
  searchGmailSenders,
  type GmailSearchResult,
  type GmailSenderMatch,
} from '../gmail/senderSearch/search';
import { check, run } from './feedApi';

export type { ApprovalResult, GmailSearchResult, GmailSenderMatch };

export type { SenderStatus };

/** A sender as the screens read it: every field the list needs. */
export type Sender = Required<
  Pick<
    NewsletterSender,
    'id' | 'address' | 'display_name' | 'detected_as' | 'status' | 'first_seen_at' | 'decided_at'
  >
>;

/** Newsletter senders: list, decide and counts (contracts/senders-api.md). */
export interface NewsletterApi {
  list(): Promise<Sender[]>;
  waitingCount(): Promise<number>;
  decide(ids: string[], status: SenderStatus): Promise<void>;
  /** Rejects those of the given senders that are still waiting; returns the ids it rejected. */
  rejectAllWaiting(ids: string[]): Promise<string[]>;
  /** Stored newsletters per sender, for the given senders. */
  storedCounts(ids: string[]): Promise<Record<string, number>>;
  /** Saved newsletters per sender, for the given senders: rejecting a sender keeps these (spec 100). */
  savedCounts(ids: string[]): Promise<Record<string, number>>;
  sender(id: string): Promise<Sender | null>;
  /** Up to 5 of a waiting sender's newest emails, newest first (spec 052). */
  previews(senderId: string): Promise<SenderPreview[]>;
  /** How far the app's first Gmail pass got (spec 062); null with no Gmail connection. */
  firstPass(): Promise<FirstPassRecord | null>;
  /**
   * Right after an approval is saved, fetch the sender's last 30 days of mail from the reader's
   * app (spec 089). Abort with 'undone' or 'rejected' to stop it.
   */
  fetchOnApprove?(
    sender: Sender,
    signal: AbortSignal,
    onStored: (count: number) => void,
  ): Promise<ApprovalResult>;
  /**
   * Spec 095: senders in the reader's Gmail (last 3 months) whose name or address contains the
   * term and that `known` says the reader doesn't have. Held in memory only.
   */
  searchGmail?(
    term: string,
    known: (address: string, name: string | null) => boolean,
    signal: AbortSignal,
  ): Promise<GmailSearchResult>;
  /** Spec 095: approve a sender found in Gmail, as Approve does; the sender as saved. */
  add?(match: Pick<GmailSenderMatch, 'address' | 'display_name'>): Promise<Sender>;
  /** Spec 095: undo the Add of a sender the reader didn't have (within 10 minutes). */
  undoAdd?(id: string): Promise<boolean>;
}

/** The first-pass fields of the reader's Gmail connection (spec 062 data-model.md). */
export interface FirstPassRecord {
  first_pass_started_at: string | null;
  first_pass_finished_at: string | null;
  first_pass_checked: number | null;
  first_pass_senders: number | null;
  first_pass_back_to: string | null;
}

export const FIRST_PASS_COLUMNS =
  'first_pass_started_at,first_pass_finished_at,first_pass_checked,first_pass_senders,first_pass_back_to';

/** A text-only preview of one recent email from a waiting sender (spec 052). */
export interface SenderPreview {
  id: string;
  subject: string;
  snippet: string;
  received_at: string;
  /** Gmail's id for the email, for its "Open in Gmail" link (spec 054). */
  message_id: string;
}

/** The most previews a waiting sender shows. */
export const PREVIEW_LIMIT = 5;

export const SENDER_COLUMNS = 'id,address,display_name,detected_as,status,first_seen_at,decided_at';

/** Senders against Supabase (PostgREST). Row-level security limits every row to the reader's own. */
export function supabaseNewsletterApi(client: SupabaseClient): NewsletterApi {
  const senders = () => client.from('newsletter_senders');
  const countPerSender = (table: 'items' | 'saved_items', ids: string[]) =>
    run(async () => {
      const counts: Record<string, number> = Object.fromEntries(ids.map((id) => [id, 0]));
      if (ids.length === 0) return counts;
      const rows = check(await client.from(table).select('sender_id').in('sender_id', ids)) as {
        sender_id: string;
      }[];
      for (const row of rows) counts[row.sender_id] = (counts[row.sender_id] ?? 0) + 1;
      return counts;
    });
  return {
    list: () => run(async () => check(await senders().select(SENDER_COLUMNS)) as Sender[]),
    waitingCount: () =>
      run(async () => {
        const result = await senders()
          .select('id', { count: 'exact', head: true })
          .eq('status', 'pending');
        check(result);
        return result.count ?? 0;
      }),
    decide: (ids, status) =>
      run(async () => {
        if (ids.length === 0) return;
        check(await senders().update({ status }).in('id', ids));
      }),
    rejectAllWaiting: (ids) =>
      run(async () => {
        if (ids.length === 0) return [];
        const rows = check(
          await senders()
            .update({ status: 'rejected' })
            .in('id', ids)
            .eq('status', 'pending')
            .select('id'),
        ) as { id: string }[];
        return rows.map((r) => r.id);
      }),
    storedCounts: (ids) => countPerSender('items', ids),
    savedCounts: (ids) => countPerSender('saved_items', ids),
    sender: (id) =>
      run(async () => {
        const rows = check(await senders().select(SENDER_COLUMNS).eq('id', id)) as Sender[];
        return rows[0] ?? null;
      }),
    previews: (senderId) =>
      run(
        async () =>
          check(
            await client
              .from('newsletter_previews')
              .select('id,subject,snippet,received_at,message_id')
              .eq('sender_id', senderId)
              .order('received_at', { ascending: false })
              .limit(PREVIEW_LIMIT),
          ) as SenderPreview[],
      ),
    firstPass: () =>
      run(async () => {
        const rows = check(
          await client.from('gmail_accounts').select(FIRST_PASS_COLUMNS).limit(1),
        ) as FirstPassRecord[];
        return rows[0] ?? null;
      }),
    fetchOnApprove: (sender, signal, onStored) =>
      runApprovalFetch({
        sender: { id: sender.id, address: sender.address, displayName: sender.display_name },
        server: supabaseApprovalServer(client),
        store: supabaseApprovalStore(client),
        gmail: gmailFull,
        signal,
        onStored,
      }),
    searchGmail: (term, known, signal) =>
      searchGmailSenders(term, {
        server: supabaseApprovalServer(client),
        reader: (token) => gmailSearchReader(token),
        known,
        signal,
      }),
    add: (match) =>
      run(async () => {
        const row = check(
          await client.rpc('add_newsletter_sender', {
            p_address: match.address,
            p_display_name: match.display_name,
          }),
        ) as Sender & Record<string, unknown>;
        return pickSender(row);
      }),
    undoAdd: (id) =>
      run(
        async () =>
          check(await client.rpc('undo_add_newsletter_sender', { p_sender_id: id })) === true,
      ),
  };
}

/** Only the columns the screens read, from a full row. */
const pickSender = (row: Sender): Sender => ({
  id: row.id,
  address: row.address,
  display_name: row.display_name,
  detected_as: row.detected_as,
  status: row.status,
  first_seen_at: row.first_seen_at,
  decided_at: row.decided_at,
});
