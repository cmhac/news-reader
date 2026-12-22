import type { SignInNotice, SignInPanelProps, SignInPhase } from '@news-reader/ui';
import { useState } from 'react';
import { isCode, normalizeCode } from '../auth/google';
import { isInviteNotice } from '../auth/inviteOnly';
import type { ConnectionState } from '../auth/useConnection';

const FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NOT_SENT = 'Couldn’t send the email';

/** Splits a message into a bold first sentence and the rest. */
export const toNotice = (text: string): SignInNotice => {
  const end = text.indexOf('. ');
  return end < 0
    ? { title: text, body: '' }
    : { title: text.slice(0, end + 1), body: text.slice(end + 2) };
};

type Props = Omit<
  SignInPanelProps,
  | 'onChangeEmail'
  | 'onEmailChange'
  | 'onGoogle'
  | 'onSend'
  | 'onSendAgain'
  | 'onCancelGoogle'
  | 'onCodeChange'
  | 'onVerify'
> & {
  onCodeChange: (value: string) => void;
  onVerify: () => Promise<void>;
  onCancelGoogle?: () => void;
  onGoogle: () => Promise<void>;
  onEmailChange: (value: string) => void;
  onSend: () => Promise<void>;
  onSendAgain: () => Promise<void>;
  onChangeEmail: () => void;
};

/** The sign-in block's state and actions (spec 026 data-model.md, Sign-in block state). */
export function useSignIn(reader: ConnectionState, invited = ''): Props {
  const [phase, setPhase] = useState<SignInPhase>('idle');
  // Spec 096: the invitation email's button fills in the invited address.
  const [email, setEmail] = useState(invited);
  const [invalid, setInvalid] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [sends, setSends] = useState(0);
  const [failure, setFailure] = useState<SignInNotice | undefined>();
  // Spec 053: the code from the email.
  const [code, setCode] = useState('');
  const [codeInvalid, setCodeInvalid] = useState(false);
  const [codeFailure, setCodeFailure] = useState<string | undefined>();
  const [verifying, setVerifying] = useState(false);
  const clearCode = () => {
    setCode('');
    setCodeInvalid(false);
    setCodeFailure(undefined);
  };

  const send = async (address: string, again: boolean) => {
    setPhase('sending');
    setFailure(undefined);
    const reason = await reader.sendLink(address);
    if (reason !== null) {
      setPhase('failed');
      // Spec 096: an invite-only refusal is its own notice (nothing was sent or made).
      setFailure(isInviteNotice(reason) ? toNotice(reason) : { title: NOT_SENT, body: reason });
      setSentTo(null);
      setSends(0);
      setEmail(address);
      return;
    }
    setSentTo(address);
    clearCode();
    setSends((n) => (again ? n + 1 : 1));
    setPhase('sent');
  };

  return {
    // A shell waiting for Google in the browser (spec 028) shows the waiting notice.
    phase: reader.waitingForBrowser ? 'browser' : phase,
    onCancelGoogle: reader.waitingForBrowser ? reader.cancelGoogle : undefined,
    email,
    invalid,
    sentTo: sentTo ?? undefined,
    sentAgain: sends > 1,
    message: reader.message ? toNotice(reader.message) : undefined,
    failure,
    code,
    codeInvalid,
    codeFailure,
    verifying,
    onCodeChange: (value) => {
      setCode(value);
      setCodeInvalid(false);
    },
    onVerify: async () => {
      if (verifying || sentTo === null) return;
      const typed = normalizeCode(code);
      if (!isCode(typed)) {
        setCodeInvalid(true);
        return;
      }
      setVerifying(true);
      setCodeFailure(undefined);
      // On success the session arrives and the sign-in page moves on to the feed.
      const reason = await reader.verifyCode(sentTo, typed);
      setVerifying(false);
      if (reason !== null) setCodeFailure(reason);
    },
    onGoogle: async () => {
      if (phase === 'google' || reader.waitingForBrowser) return;
      setPhase('google');
      await reader.signInWithGoogle();
      setPhase('idle');
    },
    onEmailChange: (value) => {
      setEmail(value);
      setInvalid(false);
    },
    onSend: async () => {
      if (phase === 'sending') return;
      const address = email.trim();
      if (!FORMAT.test(address)) {
        setInvalid(true);
        return;
      }
      await send(address, false);
    },
    onSendAgain: async () => {
      if (sentTo === null) return;
      await send(sentTo, true);
    },
    onChangeEmail: () => {
      setSentTo(null);
      setSends(0);
      clearCode();
      setEmail('');
      setPhase('idle');
    },
  };
}
