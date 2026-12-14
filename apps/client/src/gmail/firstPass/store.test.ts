import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { supabaseFirstPassStore } from './store';

function client(result: { data?: unknown; error: unknown }) {
  const rpc = vi.fn(async () => result);
  return { rpc, client: { rpc } as unknown as SupabaseClient };
}

describe('supabaseFirstPassStore (spec 062)', () => {
  it('claims the pass only when the database says yes', async () => {
    const yes = client({ data: true, error: null });
    expect(await supabaseFirstPassStore(yes.client).claim()).toBe(true);
    expect(yes.rpc).toHaveBeenCalledWith('start_gmail_first_pass');
    const no = client({ data: false, error: null });
    expect(await supabaseFirstPassStore(no.client).claim()).toBe(false);
    const down = client({ error: { message: 'x' } });
    await expect(supabaseFirstPassStore(down.client).claim()).rejects.toThrow();
  });

  it('saves a sender with its previews and the finish record', async () => {
    const ok = client({ data: null, error: null });
    const store = supabaseFirstPassStore(ok.client);
    const previews = [{ message_id: 'm', subject: 's', snippet: 'n', received_at: 't' }];
    await store.saveSender({
      address: 'a@b.test',
      displayName: 'A',
      detectedAs: 'keyword',
      previews,
    });
    expect(ok.rpc).toHaveBeenCalledWith('note_first_pass_sender', {
      p_address: 'a@b.test',
      p_display_name: 'A',
      p_detected_as: 'keyword',
      p_previews: previews,
    });
    await store.finish({ checked: 3, senders: 1, backTo: null });
    expect(ok.rpc).toHaveBeenCalledWith('finish_gmail_first_pass', {
      p_checked: 3,
      p_senders: 1,
      p_back_to: null,
    });
  });

  it('reports a failed save or finish', async () => {
    const bad = supabaseFirstPassStore(client({ error: { message: 'x' } }).client);
    await expect(
      bad.saveSender({ address: 'a@b.test', displayName: null, detectedAs: 'other', previews: [] }),
    ).rejects.toThrow();
    await expect(bad.finish({ checked: 0, senders: 0, backTo: null })).rejects.toThrow();
  });
});
