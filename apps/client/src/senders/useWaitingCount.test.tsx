import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { demoNewsletterApi } from '../data/demoApi';
import type { NewsletterApi } from '../data/sendersApi';
import { POLL_MS, useWaiting, useWaitingCount } from './useWaitingCount';

const NOW = new Date('2026-12-10T19:00:00Z');

describe('useWaitingCount', () => {
  it('counts at once, on an interval and on focus', async () => {
    const api = demoNewsletterApi(NOW);
    const waitingCount = vi
      .fn<NewsletterApi['waitingCount']>()
      .mockResolvedValueOnce(12)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(3);
    const counted = { ...api, waitingCount };
    vi.useFakeTimers();
    const { result, unmount } = renderHook(() => useWaitingCount(counted, 1000));
    expect(result.current[2]).toBe(false);
    await act(async () => undefined);
    expect(result.current[0]).toBe(12);
    expect(result.current[2]).toBe(true);
    await act(async () => vi.advanceTimersByTime(1000));
    expect(result.current[0]).toBe(12);
    await act(async () => window.dispatchEvent(new Event('focus')));
    expect(result.current[0]).toBe(3);
    expect(waitingCount).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
    act(() => result.current[1](7));
    expect(result.current[0]).toBe(7);
    unmount();
  });

  it('keeps the last count when a check fails', async () => {
    const api = demoNewsletterApi(NOW);
    const waitingCount = vi
      .fn<NewsletterApi['waitingCount']>()
      .mockResolvedValueOnce(12)
      .mockRejectedValue(new Error('offline'));
    const counted = { ...api, waitingCount };
    const { result } = renderHook(() => useWaitingCount(counted));
    await waitFor(() => expect(result.current[0]).toBe(12));
    await act(async () => window.dispatchEvent(new Event('focus')));
    expect(waitingCount).toHaveBeenCalledTimes(2);
    expect(result.current[0]).toBe(12);
  });

  it('stays at zero with no api and polls every two minutes by default', () => {
    expect(POLL_MS).toBe(120_000);
    const { result } = renderHook(() => useWaitingCount(null));
    expect(result.current[0]).toBe(0);
  });

  it('gives a harmless default outside the shell', () => {
    function Probe() {
      const waiting = useWaiting();
      waiting.set(5);
      return <p>{waiting.count}</p>;
    }
    render(<Probe />);
    expect(screen.getByText('0')).toBeInTheDocument();
  });
});
