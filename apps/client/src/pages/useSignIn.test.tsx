import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ConnectionState } from '../auth/useConnection';
import { toNotice, useSignIn } from './useSignIn';

const reader = (over: Partial<ConnectionState> = {}): ConnectionState => ({
  loading: false,
  signedInAs: null,
  connection: null,
  message: null,
  linkSent: false,
  signInWithGoogle: vi.fn(async () => {}),
  connect: vi.fn(),
  disconnect: vi.fn(),
  sendLink: vi.fn(async () => null),
  signOut: vi.fn(),
  ...over,
});

const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
};

describe('useSignIn (data-model.md, Sign-in block state)', () => {
  it('starts idle with an empty field and no notices', () => {
    const { result } = renderHook(() => useSignIn(reader()));
    expect(result.current).toMatchObject({ phase: 'idle', email: '', invalid: false });
    expect(result.current.sentTo).toBeUndefined();
    expect(result.current.message).toBeUndefined();
    expect(result.current.failure).toBeUndefined();
  });

  it('checks the address format before sending anything, and clears the error on typing', async () => {
    const r = reader();
    const { result } = renderHook(() => useSignIn(r));
    act(() => result.current.onEmailChange('reader@example'));
    await act(async () => result.current.onSend());
    expect(result.current.invalid).toBe(true);
    expect(r.sendLink).not.toHaveBeenCalled();
    act(() => result.current.onEmailChange('reader@example.com'));
    expect(result.current.invalid).toBe(false);
  });

  it('is sending while the request runs, then shows the confirmation for the trimmed address', async () => {
    const d = deferred<string | null>();
    const r = reader({ sendLink: vi.fn(() => d.promise) });
    const { result } = renderHook(() => useSignIn(r));
    act(() => result.current.onEmailChange(' reader@example.com '));
    let sent!: Promise<void>;
    act(() => void (sent = result.current.onSend()));
    expect(result.current.phase).toBe('sending');
    await act(async () => result.current.onSend());
    expect(r.sendLink).toHaveBeenCalledOnce();
    await act(async () => {
      d.resolve(null);
      await sent;
    });
    expect(r.sendLink).toHaveBeenCalledWith('reader@example.com');
    expect(result.current).toMatchObject({
      phase: 'sent',
      sentTo: 'reader@example.com',
      sentAgain: false,
    });
  });

  it('Send again sends to the same address and says a new link went out', async () => {
    const r = reader();
    const { result } = renderHook(() => useSignIn(r));
    act(() => result.current.onEmailChange('reader@example.com'));
    await act(async () => result.current.onSend());
    await act(async () => result.current.onSendAgain());
    expect(r.sendLink).toHaveBeenCalledTimes(2);
    expect(result.current).toMatchObject({ phase: 'sent', sentAgain: true });
  });

  it('a failed resend goes back to the form with the address kept and the reason', async () => {
    const r = reader();
    const { result } = renderHook(() => useSignIn(r));
    act(() => result.current.onEmailChange('reader@example.com'));
    await act(async () => result.current.onSend());
    vi.mocked(r.sendLink).mockResolvedValueOnce('No connection.');
    await act(async () => result.current.onSendAgain());
    expect(result.current).toMatchObject({
      phase: 'failed',
      email: 'reader@example.com',
      failure: { title: 'The link was not sent.', body: 'No connection.' },
    });
    expect(result.current.sentTo).toBeUndefined();
  });

  it('a failed first send keeps the address and says why; the next try clears the reason', async () => {
    const r = reader({ sendLink: vi.fn(async () => 'Too many links were asked for.') });
    const { result } = renderHook(() => useSignIn(r));
    act(() => result.current.onEmailChange('reader@example.com'));
    await act(async () => result.current.onSend());
    expect(result.current.failure?.body).toBe('Too many links were asked for.');
    expect(result.current.email).toBe('reader@example.com');
    vi.mocked(r.sendLink).mockResolvedValueOnce(null);
    await act(async () => result.current.onSend());
    expect(result.current.failure).toBeUndefined();
    expect(result.current.phase).toBe('sent');
  });

  it('Use a different email clears the field and leaves the confirmation', async () => {
    const r = reader();
    const { result } = renderHook(() => useSignIn(r));
    act(() => result.current.onEmailChange('reader@example.com'));
    await act(async () => result.current.onSend());
    await act(async () => result.current.onSendAgain());
    act(() => result.current.onChangeEmail());
    expect(result.current).toMatchObject({ phase: 'idle', email: '', sentAgain: false });
    expect(result.current.sentTo).toBeUndefined();
  });

  it('Send again does nothing without a sent address', async () => {
    const r = reader();
    const { result } = renderHook(() => useSignIn(r));
    await act(async () => result.current.onSendAgain());
    expect(r.sendLink).not.toHaveBeenCalled();
  });

  it('Google is busy until the call ends, and ignores a second press', async () => {
    const d = deferred<void>();
    const r = reader({ signInWithGoogle: vi.fn(() => d.promise) });
    const { result } = renderHook(() => useSignIn(r));
    let started!: Promise<void>;
    act(() => void (started = result.current.onGoogle()));
    expect(result.current.phase).toBe('google');
    await act(async () => result.current.onGoogle());
    expect(r.signInWithGoogle).toHaveBeenCalledOnce();
    await act(async () => {
      d.resolve();
      await started;
    });
    expect(result.current.phase).toBe('idle');
  });

  it('shows the reader message (a return error or Google failure) as a notice', () => {
    const { result } = renderHook(() =>
      useSignIn(reader({ message: 'That link is no longer valid. Ask for a new one below.' })),
    );
    expect(result.current.message).toEqual({
      title: 'That link is no longer valid.',
      body: 'Ask for a new one below.',
    });
  });
});

describe('useSignIn in a native shell (spec 028)', () => {
  it('shows the waiting notice with Cancel while Google is open in the browser', async () => {
    const cancelGoogle = vi.fn();
    const r = reader({ waitingForBrowser: true, cancelGoogle });
    const { result } = renderHook(() => useSignIn(r));
    expect(result.current.phase).toBe('browser');
    result.current.onCancelGoogle?.();
    expect(cancelGoogle).toHaveBeenCalledOnce();
    await act(async () => result.current.onGoogle());
    expect(r.signInWithGoogle).not.toHaveBeenCalled();
  });

  it('offers no Cancel when not waiting', () => {
    const { result } = renderHook(() => useSignIn(reader({ cancelGoogle: vi.fn() })));
    expect(result.current.onCancelGoogle).toBeUndefined();
  });
});

describe('toNotice', () => {
  it('splits the first sentence into a title', () => {
    expect(toNotice('Sign-in did not complete. Try again.')).toEqual({
      title: 'Sign-in did not complete.',
      body: 'Try again.',
    });
    expect(toNotice('One sentence only')).toEqual({ title: 'One sentence only', body: '' });
  });
});
