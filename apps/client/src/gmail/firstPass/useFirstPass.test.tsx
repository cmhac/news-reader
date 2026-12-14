import { renderHook, waitFor } from '@testing-library/react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import type { FirstPassRecord } from '../../data/sendersApi';
import type { FirstPassProgress } from './runFirstPass';
import { progressOf, startFirstPass, useFirstPass } from './useFirstPass';

const record: FirstPassRecord = {
  first_pass_started_at: 't0',
  first_pass_finished_at: 't1',
  first_pass_checked: 280,
  first_pass_senders: 9,
  first_pass_back_to: '2026-11-30T12:00:00Z',
};

describe('progressOf', () => {
  it('reads only a finished pass', () => {
    expect(progressOf(null)).toBeNull();
    expect(progressOf({ ...record, first_pass_finished_at: null })).toBeNull();
    expect(progressOf(record)).toEqual({
      status: 'done',
      checked: 280,
      senders: 9,
      backTo: '2026-11-30T12:00:00Z',
    });
    expect(
      progressOf({ ...record, first_pass_checked: null, first_pass_senders: null }),
    ).toMatchObject({ checked: 0, senders: 0 });
  });
});

describe('useFirstPass', () => {
  const running: FirstPassProgress = { status: 'running', checked: 3, senders: 1, backTo: null };

  it('shows the pass running in this app without asking the server', () => {
    const senders = { firstPass: vi.fn(async () => record) };
    const { result } = renderHook(() => useFirstPass(running, senders, true));
    expect(result.current).toEqual(running);
    expect(senders.firstPass).not.toHaveBeenCalled();
  });

  it('shows the saved record when no pass runs here', async () => {
    const senders = { firstPass: vi.fn(async () => record) };
    const { result } = renderHook(() =>
      useFirstPass({ ...running, status: 'skipped' }, senders, true),
    );
    await waitFor(() => expect(result.current?.checked).toBe(280));
  });

  it('says nothing without a connection or when the record cannot be read', async () => {
    const senders = { firstPass: vi.fn(async () => record) };
    expect(renderHook(() => useFirstPass(null, senders, false)).result.current).toBeNull();
    expect(senders.firstPass).not.toHaveBeenCalled();
    const failing = { firstPass: vi.fn(async () => Promise.reject(new Error('down'))) };
    const { result, unmount } = renderHook(() => useFirstPass(undefined, failing, true));
    await waitFor(() => expect(failing.firstPass).toHaveBeenCalled());
    expect(result.current).toBeNull();
    unmount();
  });
});

describe('startFirstPass', () => {
  it('runs the pass against the database functions', async () => {
    const rpc = vi.fn(async () => ({ data: false, error: null }));
    const updates: FirstPassProgress[] = [];
    const result = await startFirstPass(
      { rpc } as unknown as SupabaseClient,
      'token',
      (p) => updates.push(p),
      new AbortController().signal,
    );
    expect(rpc).toHaveBeenCalledWith('start_gmail_first_pass');
    expect(result.status).toBe('skipped');
    expect(updates).toHaveLength(1);
  });
});
