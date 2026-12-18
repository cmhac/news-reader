import { Button, CloseIcon } from '@news-reader/ui';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

export interface ConfirmSheetProps {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  /** The label of the button that leaves things as they are (default Cancel). */
  cancelLabel?: string;
  /** When set, the confirm button waits until this exact text is typed (names, emails). */
  typed?: { label: string; expected: string };
  busy?: boolean;
  /** A failure to show inside the sheet; the sheet stays open. */
  problem?: string | null;
  onConfirm: (typed: string) => void;
  onCancel: () => void;
}

const same = (a: string, b: string) => a.trim() === b.trim();

/** A confirmation at the bottom of the admin screen (spec 078). Cancel takes focus, so Enter
 * alone changes nothing; a typed confirmation must match before the button works. */
export function ConfirmSheet({
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancel',
  typed,
  busy = false,
  problem = null,
  onConfirm,
  onCancel,
}: ConfirmSheetProps) {
  const id = useId();
  const [text, setText] = useState('');
  const actions = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (input.current) input.current.focus();
    else actions.current?.querySelector<HTMLButtonElement>('[data-cancel]')?.focus();
  }, []);
  const ready = !typed || same(text, typed.expected);
  return (
    <>
      <button type="button" className="nr-backdrop" aria-label="Cancel" onClick={onCancel} />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-body`}
        className="nr-panel nr-panel--bottom nr-admin-sheet"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onCancel();
        }}
      >
        <div className="nr-admin-sheet__head">
          <h2 className="nr-panel__title" id={`${id}-title`}>
            {title}
          </h2>
          <button
            type="button"
            className="nr-admin-sheet__close"
            aria-label="Close"
            onClick={onCancel}
          >
            <CloseIcon />
          </button>
        </div>
        <div className="nr-text" id={`${id}-body`}>
          {children}
        </div>
        {typed ? (
          <>
            <label className="nr-field" htmlFor={`${id}-typed`}>
              {typed.label}
            </label>
            <input
              ref={input}
              id={`${id}-typed`}
              className="nr-input"
              autoComplete="off"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </>
        ) : null}
        {problem ? (
          <p role="alert" className="nr-message">
            {problem}
          </p>
        ) : null}
        <div className="nr-actions" ref={actions}>
          <Button
            variant="primary"
            disabled={busy || !ready}
            onClick={() => onConfirm(text.trim())}
          >
            {busy ? 'Saving…' : confirmLabel}
          </Button>
          <Button data-cancel onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
        </div>
      </div>
    </>
  );
}
