import type { SupabaseClient } from '@supabase/supabase-js';
import type { Picture } from './featured';

/**
 * Where a quick fetch stores what it read: the database functions of spec 089
 * (contracts/database.md), always as the signed-in reader. A refusal because the approval was
 * undone or the fetch was replaced is a `FetchStopped`, never a failure.
 */

export class FetchStopped extends Error {
  constructor() {
    super('The fetch was stopped.');
  }
}

export interface LetterInput {
  externalId: string;
  title: string;
  description: string | null;
  publishedAt: string;
  senderAddress: string;
  html: string;
  previewVersion: number;
}

export interface ImageInput {
  number: number;
  data: Uint8Array;
  contentType: string;
  contentId: string | null;
  size: [number, number] | null;
}

export type FetchState = 'done' | 'stopped' | 'failed';
export type StopReason =
  | 'undone'
  | 'rejected'
  | 'signed-out'
  | 'replaced'
  | 'time'
  | 'gmail-refused'
  | 'token-refused'
  | 'error';

export interface ApprovalStore {
  start(senderId: string): Promise<string>;
  storeLetter(fetchId: string, letter: LetterInput): Promise<string | null>;
  storeImage(fetchId: string, itemId: string, image: ImageInput): Promise<string>;
  saveFeatured(fetchId: string, itemId: string, pictures: Picture[]): Promise<void>;
  finish(
    fetchId: string,
    state: FetchState,
    checked: number,
    reason: StopReason | null,
  ): Promise<void>;
}

const STOPPED = /fetch-not-running|sender-not-approved|gmail-not-connected/;

function check(error: { message?: string } | null, what: string): void {
  if (!error) return;
  if (STOPPED.test(error.message ?? '')) throw new FetchStopped();
  throw new Error(`${what} failed.`);
}

export function supabaseApprovalStore(client: SupabaseClient): ApprovalStore {
  return {
    async start(senderId) {
      const { data, error } = await client.rpc('start_approval_fetch', { p_sender: senderId });
      check(error, 'Starting the fetch');
      return data as string;
    },
    async storeLetter(fetchId, letter) {
      const { data, error } = await client.rpc('store_approval_letter', {
        p_fetch: fetchId,
        p_external_id: letter.externalId,
        p_title: letter.title,
        p_description: letter.description,
        p_published_at: letter.publishedAt,
        p_sender_address: letter.senderAddress,
        p_html: letter.html,
        p_preview_version: letter.previewVersion,
      });
      check(error, 'Storing a letter');
      return (data as string | null) ?? null;
    },
    async storeImage(fetchId, itemId, image) {
      const owner = (await client.auth.getSession()).data.session?.user.id;
      if (!owner) throw new FetchStopped();
      const path = `${owner}/${itemId}/${image.number}`;
      const uploaded = await client.storage
        .from('newsletter-images')
        .upload(path, image.data, { contentType: image.contentType, upsert: false });
      if (uploaded.error) throw new Error('Uploading a picture failed.');
      const { data, error } = await client.rpc('note_approval_image', {
        p_fetch: fetchId,
        p_item: itemId,
        p_number: image.number,
        p_content_type: image.contentType,
        p_content_id: image.contentId,
        p_size_bytes: image.data.length,
        p_width: image.size?.[0] ?? null,
        p_height: image.size?.[1] ?? null,
      });
      check(error, 'Saving a picture');
      return data as string;
    },
    async saveFeatured(fetchId, itemId, pictures) {
      const { error } = await client.rpc('save_approval_featured', {
        p_fetch: fetchId,
        p_item: itemId,
        p_pictures: pictures.map((p) =>
          p.url !== null
            ? { url: p.url, width: p.width, height: p.height }
            : { image_id: p.imageId, width: p.width, height: p.height },
        ),
      });
      check(error, 'Saving the featured picture');
    },
    async finish(fetchId, state, checked, reason) {
      const { error } = await client.rpc('finish_approval_fetch', {
        p_fetch: fetchId,
        p_state: state,
        p_checked: checked,
        p_reason: reason,
      });
      check(error, 'Finishing the fetch');
    },
  };
}
