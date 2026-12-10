import { useEffect, useId, useRef, type FormEvent } from 'react';
import { Button } from '../Button/Button';
import { GoogleButton } from '../GoogleButton/GoogleButton';
import './SignInPanel.css';

/** `browser`: Google is open in the system or in-app browser of a native shell (spec 028). */
export type SignInPhase = 'idle' | 'google' | 'browser' | 'sending' | 'sent' | 'failed';

export interface SignInNotice {
  title: string;
  body: string;
}

export interface SignInPanelProps {
  phase: SignInPhase;
  email: string;
  /** The address failed the format check; nothing was sent. */
  invalid?: boolean;
  /** The address the last link went to; shows the confirmation instead of the form. */
  sentTo?: string;
  /** More than one link went to sentTo. */
  sentAgain?: boolean;
  /** A return error (old link, cancelled at Google), shown above the actions. */
  message?: SignInNotice;
  /** Why the last send failed, shown under the form. */
  failure?: SignInNotice;
  onGoogle: () => void;
  onEmailChange: (value: string) => void;
  onSend: () => void;
  onSendAgain: () => void;
  onChangeEmail: () => void;
  /** Stops waiting for the browser (spec 028); without it, no Cancel shows. */
  onCancelGoogle?: () => void;
}

/** The sign-in block of spec 026: Google, the unverified note, and the emailed link. */
export function SignInPanel(props: SignInPanelProps) {
  const { phase, email, invalid, sentTo, sentAgain, message, failure } = props;
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const hadConfirmation = useRef(false);
  const confirming = Boolean(sentTo);
  const sending = phase === 'sending';
  const waiting = phase === 'browser';

  useEffect(() => {
    if (hadConfirmation.current && !confirming) field.current?.focus();
    hadConfirmation.current = confirming;
  }, [confirming]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    props.onSend();
  };

  return (
    <div className="nr-signin-panel">
      {message ? (
        <p role="status" className="nr-signin-panel__notice">
          <strong>{message.title}</strong> {message.body}
        </p>
      ) : null}
      <GoogleButton
        busy={phase === 'google' || waiting}
        busyLabel={waiting ? 'Waiting for Google…' : undefined}
        onClick={props.onGoogle}
      />
      {waiting ? (
        <div role="status" className="nr-signin-panel__waiting">
          <p className="nr-signin-panel__text">
            <strong>Continue in your browser.</strong> Choose your Google account there, then come
            back to the app.
          </p>
          {props.onCancelGoogle ? (
            <button type="button" className="nr-signin-panel__link" onClick={props.onCancelGoogle}>
              Cancel
            </button>
          ) : null}
        </div>
      ) : null}
      <p className="nr-signin-panel__note">
        Google may say the app is unverified: Google has not reviewed it yet. Choose{' '}
        <strong>Advanced</strong>, then continue to News reader.
      </p>
      <p className="nr-signin-panel__or" aria-hidden="true">
        <span>or</span>
      </p>
      {confirming ? (
        <div role="status" className="nr-signin-panel__sent">
          <h2 className="nr-signin-panel__sent-title">Check your email</h2>
          <p className="nr-signin-panel__text">
            We sent a sign-in link to <strong className="nr-signin-panel__address">{sentTo}</strong>
            . Open it on this device to finish signing in.
          </p>
          {sentAgain ? (
            <p className="nr-signin-panel__again">A new link was sent. Use the newest one.</p>
          ) : null}
          <div className="nr-signin-panel__actions">
            <Button disabled={sending} aria-busy={sending || undefined} onClick={props.onSendAgain}>
              {sending ? 'Sending…' : 'Send again'}
            </Button>
            <button type="button" className="nr-signin-panel__link" onClick={props.onChangeEmail}>
              Use a different email
            </button>
          </div>
        </div>
      ) : (
        <form className="nr-signin-panel__form" noValidate onSubmit={submit}>
          <label htmlFor={`${id}-email`}>Email address</label>
          <input
            ref={field}
            id={`${id}-email`}
            className="nr-signin-panel__input"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? `${id}-error` : undefined}
            onChange={(event) => props.onEmailChange(event.target.value)}
          />
          {invalid ? (
            <p id={`${id}-error`} className="nr-signin-panel__error">
              Enter a full email address, like name@example.com.
            </p>
          ) : null}
          <Button type="submit" disabled={sending} aria-busy={sending || undefined}>
            {sending ? 'Sending…' : 'Email me a sign-in link'}
          </Button>
        </form>
      )}
      {failure && !confirming ? (
        <p role="alert" className="nr-signin-panel__notice">
          <strong>{failure.title}</strong> {failure.body}
        </p>
      ) : null}
    </div>
  );
}
