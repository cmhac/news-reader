import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ACCESS, fakeClient, googleSession } from '../../tests/fakes';
import { LEAVING_KEY, saveLeaving } from '../feed/leaving';
import { PLACES_KEY, readPlace, rememberPlace } from '../feed/readingPlaces';
import type { FirstPassProgress } from '../gmail/firstPass/runFirstPass';

const pass = vi.hoisted(() => ({
  calls: [] as { token: string; signal: AbortSignal; report: (p: FirstPassProgress) => void }[],
  finish: null as null | (() => void),
}));
vi.mock('../gmail/firstPass/useFirstPass', () => ({
  startFirstPass: vi.fn(
    (
      _client: unknown,
      token: string,
      report: (p: FirstPassProgress) => void,
      signal: AbortSignal,
    ) => {
      pass.calls.push({ token, signal, report });
      return new Promise<FirstPassProgress>((resolve) => {
        pass.finish = () => resolve({ status: 'done', checked: 0, senders: 0, backTo: null });
      });
    },
  ),
}));

import { useConnection } from './useConnection';

const GMAIL = 'https://www.googleapis.com/auth/gmail.readonly';

function setup() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify({ scope: `openid ${GMAIL}` }))),
  );
  const fake = fakeClient();
  const hook = renderHook(() => useConnection(fake.client));
  return { fake, hook };
}

afterEach(() => {
  pass.calls.length = 0;
  pass.finish = null;
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
  window.localStorage.clear();
});

describe('first Gmail pass hand-off (spec 062)', () => {
  it('starts one pass with the access token after connecting, and shows its progress', async () => {
    const log = vi.spyOn(console, 'log');
    const { fake, hook } = setup();
    window.sessionStorage.setItem('gmail-intent', 'connect');
    await act(async () => fake.emit('SIGNED_IN', googleSession()));
    await waitFor(() => expect(pass.calls).toHaveLength(1));
    expect(pass.calls[0]?.token).toBe(ACCESS);

    const running = { status: 'running', checked: 120, senders: 5, backTo: 'x' } as const;
    act(() => pass.calls[0]?.report(running));
    expect(hook.result.current.firstPass).toEqual(running);

    // A second return from Google while it runs does not start another.
    window.sessionStorage.setItem('gmail-intent', 'connect');
    await act(async () => fake.emit('SIGNED_IN', googleSession()));
    await waitFor(() => expect(fake.rpc).toHaveBeenCalledTimes(2));
    expect(pass.calls).toHaveLength(1);

    await act(async () => pass.finish?.());
    window.sessionStorage.setItem('gmail-intent', 'connect');
    await act(async () => fake.emit('SIGNED_IN', googleSession()));
    await waitFor(() => expect(pass.calls).toHaveLength(2));

    // The token never reaches storage or the console.
    const stored = JSON.stringify({ ...window.localStorage, ...window.sessionStorage });
    expect(stored).not.toContain(ACCESS);
    expect(JSON.stringify(log.mock.calls)).not.toContain(ACCESS);
    log.mockRestore();
  });

  it('does not start a pass for a plain sign-in or a failed connection', async () => {
    const { fake, hook } = setup();
    await act(async () => fake.emit('SIGNED_IN', googleSession()));
    await waitFor(() => expect(hook.result.current.loading).toBe(false));
    window.sessionStorage.setItem('gmail-intent', 'connect');
    await act(async () => fake.emit('SIGNED_IN', googleSession({ provider_token: null })));
    await waitFor(() => expect(hook.result.current.message).toMatch(/wasn’t connected/));
    expect(pass.calls).toHaveLength(0);
  });

  it('stops the pass on sign-out and on disconnect', async () => {
    const { fake, hook } = setup();
    window.sessionStorage.setItem('gmail-intent', 'connect');
    await act(async () => fake.emit('SIGNED_IN', googleSession()));
    await waitFor(() => expect(pass.calls).toHaveLength(1));
    await act(async () => fake.emit('SIGNED_OUT', null));
    await waitFor(() => expect(pass.calls[0]?.signal.aborted).toBe(true));

    await act(async () => pass.finish?.());
    window.sessionStorage.setItem('gmail-intent', 'connect');
    await act(async () => fake.emit('SIGNED_IN', googleSession()));
    await waitFor(() => expect(pass.calls).toHaveLength(2));
    act(() => pass.calls[1]?.report({ status: 'running', checked: 1, senders: 0, backTo: null }));
    act(() => hook.result.current.disconnect());
    expect(pass.calls[1]?.signal.aborted).toBe(true);
    expect(hook.result.current.firstPass).toBeNull();
  });

  it('stops the pass when the app closes', async () => {
    const { fake, hook } = setup();
    window.sessionStorage.setItem('gmail-intent', 'connect');
    await act(async () => fake.emit('SIGNED_IN', googleSession()));
    await waitFor(() => expect(pass.calls).toHaveLength(1));
    hook.unmount();
    expect(pass.calls[0]?.signal.aborted).toBe(true);
  });
});

describe('reading places on this device (spec 112)', () => {
  it('are forgotten on sign-out and on Gmail disconnect', async () => {
    const { hook } = setup();
    rememberPlace('letter-1', 0.4, Date.now());
    await act(async () => hook.result.current.signOut());
    await waitFor(() => expect(readPlace('letter-1', Date.now())).toBeNull());
    expect(window.localStorage.getItem(PLACES_KEY)).toBeNull();

    rememberPlace('letter-2', 0.4, Date.now());
    act(() => hook.result.current.disconnect());
    expect(readPlace('letter-2', Date.now())).toBeNull();
  });

  it('and so are the read newsletters waiting to leave the feed’s group (spec 128)', async () => {
    const { hook } = setup();
    saveLeaving({ 'letter-1': [Date.now(), 0] });
    await act(async () => hook.result.current.signOut());
    await waitFor(() => expect(window.localStorage.getItem(LEAVING_KEY)).toBeNull());

    saveLeaving({ 'letter-2': [Date.now(), 0] });
    act(() => hook.result.current.disconnect());
    expect(window.localStorage.getItem(LEAVING_KEY)).toBeNull();
  });
});
