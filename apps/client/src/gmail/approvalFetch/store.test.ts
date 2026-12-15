import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { FetchStopped, supabaseApprovalStore } from './store';

function client(
  opts: {
    rpc?: (name: string, args: unknown) => unknown;
    upload?: unknown;
    user?: string | null;
  } = {},
) {
  const upload = vi.fn(async () => opts.upload ?? { data: {}, error: null });
  const rpc = vi.fn(async (name: string, args: unknown) =>
    opts.rpc ? opts.rpc(name, args) : { data: 'id-1', error: null },
  );
  const user = opts.user === undefined ? 'u1' : opts.user;
  const c = {
    rpc,
    storage: { from: vi.fn(() => ({ upload })) },
    auth: { getSession: async () => ({ data: { session: user ? { user: { id: user } } : null } }) },
  };
  return { c: c as unknown as SupabaseClient, rpc, upload, from: c.storage.from };
}

const letter = {
  externalId: 'm1',
  title: 'T',
  description: null,
  publishedAt: '2026-12-15T00:00:00.000Z',
  senderAddress: 'a@b.test',
  html: '<p></p>',
  previewVersion: 1,
};

describe('supabaseApprovalStore', () => {
  it('calls the spec 089 database functions with the reader’s session', async () => {
    const { c, rpc, upload, from } = client();
    const store = supabaseApprovalStore(c);
    expect(await store.start('s1')).toBe('id-1');
    expect(rpc).toHaveBeenLastCalledWith('start_approval_fetch', { p_sender: 's1' });
    expect(await store.storeLetter('f1', letter)).toBe('id-1');
    expect(rpc).toHaveBeenLastCalledWith('store_approval_letter', {
      p_fetch: 'f1',
      p_external_id: 'm1',
      p_title: 'T',
      p_description: null,
      p_published_at: '2026-12-15T00:00:00.000Z',
      p_sender_address: 'a@b.test',
      p_html: '<p></p>',
      p_preview_version: 1,
    });
    const data = new Uint8Array([1, 2, 3]);
    expect(
      await store.storeImage('f1', 'i1', {
        number: 2,
        data,
        contentType: 'image/png',
        contentId: 'c',
        size: [4, 5],
      }),
    ).toBe('id-1');
    expect(from).toHaveBeenCalledWith('newsletter-images');
    expect(upload).toHaveBeenCalledWith('u1/i1/2', data, {
      contentType: 'image/png',
      upsert: false,
    });
    expect(rpc).toHaveBeenLastCalledWith('note_approval_image', {
      p_fetch: 'f1',
      p_item: 'i1',
      p_number: 2,
      p_content_type: 'image/png',
      p_content_id: 'c',
      p_size_bytes: 3,
      p_width: 4,
      p_height: 5,
    });
    await store.storeImage('f1', 'i1', {
      number: 3,
      data,
      contentType: 'image/gif',
      contentId: null,
      size: null,
    });
    expect(rpc).toHaveBeenLastCalledWith(
      'note_approval_image',
      expect.objectContaining({ p_width: null, p_height: null }),
    );
    await store.saveFeatured('f1', 'i1', [
      { url: 'https://a.test/x', imageId: null, width: 600, height: 300 },
      { url: null, imageId: 'img', width: 600, height: 300 },
    ]);
    expect(rpc).toHaveBeenLastCalledWith('save_approval_featured', {
      p_fetch: 'f1',
      p_item: 'i1',
      p_pictures: [
        { url: 'https://a.test/x', width: 600, height: 300 },
        { image_id: 'img', width: 600, height: 300 },
      ],
    });
    await store.finish('f1', 'done', 4, null);
    expect(rpc).toHaveBeenLastCalledWith('finish_approval_fetch', {
      p_fetch: 'f1',
      p_state: 'done',
      p_checked: 4,
      p_reason: null,
    });
  });

  it('returns null for a letter already stored', async () => {
    const { c } = client({ rpc: () => ({ data: null, error: null }) });
    expect(await supabaseApprovalStore(c).storeLetter('f1', letter)).toBeNull();
  });

  it('turns an undone approval into FetchStopped and anything else into an error', async () => {
    const stopped = supabaseApprovalStore(
      client({ rpc: () => ({ data: null, error: { message: 'sender-not-approved' } }) }).c,
    );
    await expect(stopped.storeLetter('f1', letter)).rejects.toBeInstanceOf(FetchStopped);
    await expect(stopped.finish('f1', 'done', 0, null)).rejects.toBeInstanceOf(FetchStopped);
    const broken = supabaseApprovalStore(client({ rpc: () => ({ data: null, error: {} }) }).c);
    await expect(broken.start('s1')).rejects.toThrow('Starting the fetch failed.');
    await expect(broken.saveFeatured('f1', 'i1', [])).rejects.toThrow('failed');
  });

  it('stops without a session and fails when the upload fails', async () => {
    const image = {
      number: 1,
      data: new Uint8Array(1),
      contentType: 'image/png',
      contentId: null,
      size: null,
    };
    await expect(
      supabaseApprovalStore(client({ user: null }).c).storeImage('f1', 'i1', image),
    ).rejects.toBeInstanceOf(FetchStopped);
    await expect(
      supabaseApprovalStore(
        client({ upload: { data: null, error: { message: 'x' } } }).c,
      ).storeImage('f1', 'i1', image),
    ).rejects.toThrow('Uploading a picture failed.');
  });
});
