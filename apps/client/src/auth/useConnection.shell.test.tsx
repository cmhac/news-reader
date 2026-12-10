import { act, renderHook, waitFor } from '@testing-library/react';
import { AuthPKCECodeVerifierMissingError } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeClient, googleSession } from '../../tests/fakes';

const shell = vi.hoisted(() => ({ kind: 'phone' as 'phone' | 'desktop' | 'browser' }));
const app = vi.hoisted(() => {
  const state: { listener?: (e: { url: string }) => void; launch?: { url: string } } = {};
  const remove = vi.fn(async () => undefined);
  return {
    state,
    remove,
    App: {
      addListener: vi.fn(async (_event: string, listener: (e: { url: string }) => void) => {
        state.listener = listener;
        return { remove };
      }),
      getLaunchUrl: vi.fn(async () => state.launch),
    },
  };
});
const browser = vi.hoisted(() => {
  const state: { closed?: () => void } = {};
  return {
    state,
    stop: vi.fn(),
    closeBrowser: vi.fn(async () => undefined),
    openOutside: vi.fn(async () => undefined),
  };
});
vi.mock('@capacitor/app', () => ({ App: app.App }));
vi.mock('../native/appLink', async (actual) => ({
  ...(await actual<typeof import('../native/appLink')>()),
  shellKind: () => shell.kind,
  inShell: () => shell.kind !== 'browser',
}));
vi.mock('../native/openOutside', () => ({
  openOutside: browser.openOutside,
  closeBrowser: browser.closeBrowser,
  onBrowserClosed: (listener: () => void) => {
    browser.state.closed = listener;
    return browser.stop;
  },
}));

import { AFTER_SIGN_IN } from '../shell/afterSignIn';
import { CLOSE_GRACE_MS, NOT_COMPLETED, useConnection, WRONG_DEVICE } from './useConnection';

const LINK = 'io.chrishacker.newsreader://sign-in';

function setup(exchangeError: Error | null = null) {
  const fake = fakeClient();
  const exchange = vi.fn(async () => ({ data: {}, error: exchangeError }));
  (fake.auth as unknown as Record<string, unknown>).exchangeCodeForSession = exchange;
  (fake.auth as unknown as Record<string, unknown>).getSession = async () => ({
    data: { session: null },
  });
  fake.auth.signInWithOAuth.mockResolvedValue({ data: { url: 'https://google' }, error: null });
  fake.auth.linkIdentity.mockResolvedValue({ data: { url: 'https://google' }, error: null });
  const hook = renderHook(() => useConnection(fake.client));
  return { fake, exchange, hook };
}

beforeEach(() => {
  shell.kind = 'phone';
  app.state.launch = undefined;
  window.history.replaceState({}, '', '/');
});
afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
});

describe('useConnection on a phone (spec 028)', () => {
  it('finishes a returned code from an app link and saves Gmail after Google', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ scope: 'https://www.googleapis.com/auth/gmail.readonly' })),
      ),
    );
    const { fake, exchange, hook } = setup();
    await act(async () => hook.result.current.signInWithGoogle());
    expect(hook.result.current.waitingForBrowser).toBe(true);
    await act(async () => app.state.listener?.({ url: `${LINK}?code=abc` }));
    expect(exchange).toHaveBeenCalledWith('abc');
    expect(browser.closeBrowser).toHaveBeenCalled();
    expect(hook.result.current.waitingForBrowser).toBe(false);
    await act(async () => fake.emit('SIGNED_IN', googleSession()));
    await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('connect_gmail', expect.anything()));
  });

  it('handles a link that started the app', async () => {
    app.state.launch = { url: `${LINK}#error_code=otp_expired` };
    const { hook } = setup();
    await waitFor(() =>
      expect(hook.result.current.message).toBe(
        'That link is no longer valid. Ask for a new one below.',
      ),
    );
  });

  it('says to open the link on the other device', async () => {
    const { hook } = setup(new AuthPKCECodeVerifierMissingError());
    await act(async () => app.state.listener?.({ url: `${LINK}?code=abc` }));
    expect(hook.result.current.message).toBe(WRONG_DEVICE);
  });

  it('ignores other app links and a repeated link', async () => {
    const { exchange, hook } = setup();
    await act(async () => app.state.listener?.({ url: 'io.chrishacker.newsreader://feed' }));
    await act(async () => app.state.listener?.({ url: `${LINK}?code=abc` }));
    await act(async () => app.state.listener?.({ url: `${LINK}?code=abc` }));
    expect(exchange).toHaveBeenCalledOnce();
    expect(hook.result.current.message).toBeNull();
  });

  it('counts a closed browser as a cancel, unless the app link arrives first', async () => {
    vi.useFakeTimers();
    const { hook } = setup();
    await act(async () => hook.result.current.signInWithGoogle());
    act(() => browser.state.closed?.());
    await act(async () => app.state.listener?.({ url: `${LINK}?code=abc` }));
    act(() => vi.advanceTimersByTime(CLOSE_GRACE_MS));
    expect(hook.result.current.message).toBeNull();

    await act(async () => hook.result.current.signInWithGoogle());
    act(() => browser.state.closed?.());
    act(() => vi.advanceTimersByTime(CLOSE_GRACE_MS));
    expect(hook.result.current.message).toBe(NOT_COMPLETED);
    expect(hook.result.current.waitingForBrowser).toBe(false);
  });

  it('cancels by hand, only while waiting', async () => {
    const { hook } = setup();
    act(() => hook.result.current.cancelGoogle?.());
    expect(hook.result.current.message).toBeNull();
    await act(async () => hook.result.current.signInWithGoogle());
    act(() => hook.result.current.cancelGoogle?.());
    expect(hook.result.current.message).toBe(NOT_COMPLETED);
  });

  it('does not wait when Google could not be opened', async () => {
    const { fake, hook } = setup();
    fake.auth.signInWithOAuth.mockResolvedValueOnce({ data: null, error: new Error('x') });
    await act(async () => hook.result.current.signInWithGoogle());
    expect(hook.result.current.waitingForBrowser).toBe(false);
    expect(hook.result.current.message).toBe('Could not start Google sign-in.');
  });

  it('stops listening when unmounted', async () => {
    const { hook } = setup();
    hook.unmount();
    await Promise.resolve();
    expect(app.remove).toHaveBeenCalled();
    expect(browser.stop).toHaveBeenCalled();
  });
});

describe('useConnection in the desktop shell (spec 028)', () => {
  it('finishes a return the shell loaded into the sign-in page and cleans the address', async () => {
    shell.kind = 'desktop';
    window.history.replaceState({}, '', '/sign-in?code=abc');
    const { exchange } = setup();
    await waitFor(() => expect(exchange).toHaveBeenCalledWith('abc'));
    expect(window.location.search).toBe('');
    expect(app.App.addListener).not.toHaveBeenCalled();
  });

  it('leaves other pages and a bare sign-in page alone', async () => {
    shell.kind = 'desktop';
    window.history.replaceState({}, '', '/sign-in');
    const first = setup();
    first.hook.unmount();
    window.history.replaceState({}, '', '/feed?code=abc');
    const { exchange } = setup();
    await act(async () => Promise.resolve());
    expect(first.exchange).not.toHaveBeenCalled();
    expect(exchange).not.toHaveBeenCalled();
  });

  it('comes back to Settings after connecting Gmail', async () => {
    shell.kind = 'desktop';
    window.history.replaceState({}, '', '/settings');
    const { hook } = setup();
    await act(async () => hook.result.current.connect());
    expect(window.sessionStorage.getItem(AFTER_SIGN_IN)).toBe('/settings');
    await waitFor(() => expect(hook.result.current.waitingForBrowser).toBe(true));
  });

  it('a phone does not set a return page when connecting', async () => {
    const { hook } = setup();
    await act(async () => hook.result.current.connect());
    expect(window.sessionStorage.getItem(AFTER_SIGN_IN)).toBeNull();
  });
});
