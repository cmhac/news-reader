import { Button, CloseIcon } from '@news-reader/ui';
import { useEffect, useId, useRef, useState } from 'react';

export interface InviteSheetProps {
  /** Sends the invitation; resolves when it was saved, rejects with a message for the sheet. */
  onSend: (email: string) => Promise<void>;
  onClose: () => void;
}

/** Invite someone (spec 096): one address, and what the invitation allows. */
export function InviteSheet({ onSend, onClose }: InviteSheetProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => input.current?.focus(), []);
  const send = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await onSend(email);
    } catch (error) {
      setProblem((error as Error).message);
      setBusy(false);
      // The disabled button dropped focus; put it back in the field to fix the address.
      input.current?.focus();
    }
  };
  return (
    <>
      <button type="button" className="nr-backdrop" aria-label="Cancel" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-body`}
        className="nr-panel nr-panel--bottom nr-admin-sheet"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
      >
        <div className="nr-admin-sheet__head">
          <h2 className="nr-panel__title" id={`${id}-title`}>
            Invite someone
          </h2>
          <button
            type="button"
            className="nr-admin-sheet__close"
            aria-label="Close"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>
        <form
          className="nr-admin-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <p className="nr-text" id={`${id}-body`}>
            They get an email with a button to the sign-in page. They can create an account only
            with this address, by email or with Google, and connect only this Gmail. The invitation
            works for 30 days.
          </p>
          <label className="nr-field" htmlFor={`${id}-email`}>
            Email address
          </label>
          <input
            ref={input}
            id={`${id}-email`}
            className="nr-input"
            type="email"
            inputMode="email"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {problem ? (
            <p role="alert" className="nr-message">
              {problem}
            </p>
          ) : null}
          <div className="nr-actions">
            <Button type="submit" variant="primary" disabled={busy || email.trim() === ''}>
              {busy ? 'Sending…' : 'Send invitation'}
            </Button>
            <Button onClick={onClose} disabled={busy}>
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </>
  );
}
