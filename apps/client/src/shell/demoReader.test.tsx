import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { demoServices } from '../data/backend';
import {
  AppProvider,
  DEMO_PASS_TICK_MS,
  DEMO_PASS_TICKS,
  demoPassAt,
  useApp,
  useDemoReader,
} from './AppContext';

afterEach(() => vi.useRealTimers());

describe('sample first pass (spec 062)', () => {
  it('words each tick, ending done', () => {
    const now = new Date('2026-12-14T15:00:00Z');
    expect(demoPassAt(0, now)).toEqual({ status: 'running', checked: 0, senders: 0, backTo: null });
    expect(demoPassAt(2, now)).toMatchObject({ status: 'running', checked: 96, senders: 6 });
    expect(demoPassAt(DEMO_PASS_TICKS, now).status).toBe('done');
    expect(demoPassAt(9, now).senders).toBe(15);
    expect(demoPassAt(1).backTo).not.toBeNull();
  });

  it('moves newsletters only for the sample reader whose Gmail allows it (spec 118)', async () => {
    expect(renderHook(() => useDemoReader()).result.current.connection?.syncEnabled).toBe(false);
    const { result } = renderHook(() => useDemoReader('gmail'));
    expect(result.current.connection?.syncEnabled).toBe(true);
    await act(async () => expect(await result.current.setMoveNewsletters(true)).toBe(true));
    expect(result.current.connection?.movesNewsletters).toBe(true);
  });

  it('connects the new sample reader and plays the pass', async () => {
    vi.useFakeTimers();
    const { result, unmount } = renderHook(() => useDemoReader('onboarding'));
    expect(result.current.connection).toBeNull();
    act(() => result.current.connect());
    expect(result.current.connection?.email).toBe('reader@example.com');
    expect(result.current.message).toBe('Gmail connected: reader@example.com');
    expect(result.current.firstPass?.status).toBe('running');
    await act(async () => vi.advanceTimersByTime(DEMO_PASS_TICK_MS * DEMO_PASS_TICKS));
    expect(result.current.firstPass?.status).toBe('done');
    await act(async () => vi.advanceTimersByTime(DEMO_PASS_TICK_MS * 3));
    expect(result.current.firstPass?.status).toBe('done');
    act(() => result.current.connect());
    expect(result.current.message).toBe('This is the sample app, so nothing was sent');
    unmount();
  });

  it('stops the pass when the app closes, and the usual sample reader is connected', () => {
    vi.useFakeTimers();
    const fresh = renderHook(() => useDemoReader('onboarding'));
    act(() => fresh.result.current.connect());
    fresh.unmount();
    const usual = renderHook(() => useDemoReader());
    expect(usual.result.current.connection).not.toBeNull();
    act(() => usual.result.current.connect());
    expect(usual.result.current.firstPass).toBeNull();
    usual.unmount();
  });

  it('passes the backend variant to the sample reader', () => {
    function Who() {
      const app = useApp();
      return <p>{app.kind === 'ready' && app.reader.connection ? 'connected' : 'not connected'}</p>;
    }
    render(
      <AppProvider backend={{ kind: 'demo', variant: 'onboarding', ...demoServices() }}>
        <Who />
      </AppProvider>,
    );
    expect(screen.getByText('not connected')).toBeInTheDocument();
  });
});
