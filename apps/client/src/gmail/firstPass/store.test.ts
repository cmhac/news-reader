import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { supabaseFirstPassStore, supabaseSenderScorer } from './store';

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
      finding: { foundBy: 'rules' },
    });
    expect(ok.rpc).toHaveBeenCalledWith('note_first_pass_sender', {
      p_address: 'a@b.test',
      p_display_name: 'A',
      p_detected_as: 'keyword',
      p_previews: previews,
      p_found_by: 'rules',
      p_model_version: null,
      p_model_score: null,
    });
    await store.saveSender({
      address: 'a@b.test',
      displayName: 'A',
      detectedAs: 'keyword',
      previews,
      finding: { foundBy: 'model', modelVersion: 'v1', modelScore: 0.4 },
    });
    expect(ok.rpc).toHaveBeenLastCalledWith(
      'note_first_pass_sender',
      expect.objectContaining({ p_found_by: 'model', p_model_version: 'v1', p_model_score: 0.4 }),
    );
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
      bad.saveSender({
        address: 'a@b.test',
        displayName: null,
        detectedAs: 'other',
        previews: [],
        finding: { foundBy: 'rules' },
      }),
    ).rejects.toThrow();
    await expect(bad.finish({ checked: 0, senders: 0, backTo: null })).rejects.toThrow();
  });
});

describe('supabaseSenderScorer (spec 095)', () => {
  const candidates = [{ address: 'a@b.test', display_name: 'A', subject: 's', snippet: 'n' }];
  function functions(result: unknown) {
    const invoke = vi.fn(async () => {
      if (result instanceof Error) throw result;
      return result;
    });
    return { invoke, client: { functions: { invoke } } as unknown as SupabaseClient };
  }

  it('sends the candidates to the score action and returns the reply', async () => {
    const reply = { version: 'v1', results: [{ score: 0.4, suggest: true }] };
    const ok = functions({ data: reply, error: null });
    expect(await supabaseSenderScorer(ok.client).score(candidates)).toEqual(reply);
    expect(ok.invoke).toHaveBeenCalledWith('gmail-approval', {
      body: { action: 'score', candidates },
    });
  });

  it('answers null when the model is unavailable or the reply is not usable', async () => {
    const replies = [
      { data: null, error: { context: { status: 503 } } },
      { data: null, error: null },
      { data: { version: 1, results: [] }, error: null },
      { data: { version: 'v1', results: 'x' }, error: null },
      { data: { version: 'v1', results: [{ score: '1', suggest: true }] }, error: null },
      { data: { version: 'v1', results: [{ score: 1, suggest: 'yes' }] }, error: null },
      { data: { version: 'v1', results: [null] }, error: null },
      new Error('offline'),
    ];
    for (const reply of replies) {
      expect(await supabaseSenderScorer(functions(reply).client).score(candidates)).toBeNull();
    }
  });
});
