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
  setMoveNewsletters: vi.fn(async () => true),
  disconnect: vi.fn(),
  sendLink: vi.fn(async () => null),
  verifyCode: vi.fn(async () => null),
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
      failure: { title: 'Couldn’t send the email', body: 'No connection.' },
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

  it('fills in the invited address (spec 096)', () => {
    const { result } = renderHook(() => useSignIn(reader(), 'maya@example.com'));
    expect(result.current.email).toBe('maya@example.com');
  });

  it('shows an invite-only refusal as its own notice, keeping the address (spec 096)', async () => {
    const reason =
      'News reader is invite-only for now. There’s no invitation for ana@example.com, so no account was made and no email was sent.';
    const { result } = renderHook(() => useSignIn(reader({ sendLink: vi.fn(async () => reason) })));
    act(() => result.current.onEmailChange('ana@example.com'));
    await act(async () => result.current.onSend());
    expect(result.current.failure).toEqual({
      title: 'News reader is invite-only for now.',
      body: 'There’s no invitation for ana@example.com, so no account was made and no email was sent.',
    });
    expect(result.current.email).toBe('ana@example.com');
  });

  it('shows the reader message (a return error or Google failure) as a notice', () => {
    const { result } = renderHook(() =>
      useSignIn(reader({ message: 'That link no longer works. Get a new one below.' })),
    );
    expect(result.current.message).toEqual({
      title: 'That link no longer works.',
      body: 'Get a new one below.',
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
    expect(toNotice('Couldn’t sign you in. Try again.')).toEqual({
      title: 'Couldn’t sign you in.',
      body: 'Try again.',
    });
    expect(toNotice('One sentence only')).toEqual({ title: 'One sentence only', body: '' });
  });

  describe('code from the email (spec 053, data-model.md Sign-in code)', () => {
    const sentAs = async (r: ConnectionState) => {
      const hook = renderHook(() => useSignIn(r));
      act(() => hook.result.current.onEmailChange('reader@example.com'));
      await act(async () => hook.result.current.onSend());
      return hook;
    };

    it('does nothing before an email was sent', async () => {
      const r = reader();
      const { result } = renderHook(() => useSignIn(r));
      await act(async () => result.current.onVerify());
      expect(r.verifyCode).not.toHaveBeenCalled();
    });

    it('checks the format first, ignoring spaces, and clears the error on typing', async () => {
      const r = reader();
      const { result } = await sentAs(r);
      expect(result.current.code).toBe('');
      act(() => result.current.onCodeChange('12 34'));
      await act(async () => result.current.onVerify());
      expect(result.current.codeInvalid).toBe(true);
      expect(r.verifyCode).not.toHaveBeenCalled();
      act(() => result.current.onCodeChange(' 123 456 '));
      expect(result.current.codeInvalid).toBe(false);
      await act(async () => result.current.onVerify());
      expect(r.verifyCode).toHaveBeenCalledWith('reader@example.com', '123456');
      expect(result.current.codeFailure).toBeUndefined();
      expect(result.current.verifying).toBe(false);
    });

    it('is busy while checking and ignores a second press', async () => {
      const d = deferred<string | null>();
      const r = reader({ verifyCode: vi.fn(() => d.promise) });
      const { result } = await sentAs(r);
      act(() => result.current.onCodeChange('123456'));
      let first!: Promise<void>;
      act(() => {
        first = result.current.onVerify();
      });
      expect(result.current.verifying).toBe(true);
      await act(async () => result.current.onVerify());
      expect(r.verifyCode).toHaveBeenCalledOnce();
      await act(async () => {
        d.resolve('That code didn’t work.');
        await first;
      });
      expect(result.current.verifying).toBe(false);
      expect(result.current.codeFailure).toBe('That code didn’t work.');
    });

    it('starts the code over when the email is sent again or the address changes', async () => {
      const r = reader({ verifyCode: vi.fn(async () => 'No.') });
      const { result } = await sentAs(r);
      act(() => result.current.onCodeChange('123456'));
      await act(async () => result.current.onVerify());
      expect(result.current.codeFailure).toBe('No.');
      await act(async () => result.current.onSendAgain());
      expect(result.current).toMatchObject({ code: '', codeInvalid: false });
      expect(result.current.codeFailure).toBeUndefined();
      act(() => result.current.onCodeChange('999999'));
      act(() => result.current.onChangeEmail());
      expect(result.current.code).toBe('');
    });
  });
});
