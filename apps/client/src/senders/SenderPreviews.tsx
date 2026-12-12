import { useId, useState } from 'react';
import type { NewsletterApi, Sender, SenderPreview } from '../data/sendersApi';
import { firstSeenLabel, senderName } from './labels';
import './senderPreviews.css';

type Load =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; list: SenderPreview[] }
  | { kind: 'error' };

/** The line above every open list (Chris's wording, issue 95). */
export const PREVIEWS_INTRO = 'Review some examples of recent emails from this sender';

/**
 * A waiting sender's caret and, when open, its recent emails (spec 052): subject,
 * time and first line of up to 5, newest first. Text only; tapping one does nothing.
 * Returns the two parts separately: the caret leads the sender row, the panel ends it.
 */
export function useSenderPreviews(
  sender: Sender,
  load: NewsletterApi['previews'],
): { caret: React.ReactNode; panel: React.ReactNode } {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<Load>({ kind: 'idle' });
  const id = useId();
  const fetch = () => {
    setState({ kind: 'loading' });
    load(sender.id).then(
      (list) => setState({ kind: 'ready', list }),
      () => setState({ kind: 'error' }),
    );
  };
  const toggle = () => {
    // Loads once, on the first open; closing and opening again keeps what loaded.
    if (!open && state.kind === 'idle') fetch();
    setOpen(!open);
  };
  return {
    caret: (
      <button
        type="button"
        className="nr-previews__caret"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`Recent emails from ${senderName(sender)}`}
        onClick={toggle}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16">
          <path d={open ? 'M6 9l6 6 6-6' : 'M9 6l6 6-6 6'} />
        </svg>
      </button>
    ),
    panel: open ? (
      <div id={id} className="nr-previews">
        <p className="nr-previews__intro">{PREVIEWS_INTRO}</p>
        <Body state={state} retry={fetch} />
      </div>
    ) : null,
  };
}

function Body({ state, retry }: { state: Load; retry: () => void }) {
  if (state.kind === 'ready' && state.list.length > 0) {
    const now = new Date();
    return (
      <ol className="nr-previews__list" aria-label="Recent emails">
        {state.list.map((p) => (
          <li key={p.id} className="nr-preview">
            <p className="nr-preview__subject">{p.subject.trim() || '(no subject)'}</p>
            <p className="nr-preview__time">{firstSeenLabel(p.received_at, now)}</p>
            {p.snippet ? <p className="nr-preview__snippet">{p.snippet}</p> : null}
          </li>
        ))}
      </ol>
    );
  }
  if (state.kind === 'ready') {
    return <p className="nr-previews__note">No recent emails to show yet.</p>;
  }
  if (state.kind === 'error') {
    return (
      <div className="nr-previews__error">
        <p className="nr-previews__note">Recent emails did not load.</p>
        <button type="button" className="nr-linkbutton" onClick={retry}>
          Try again
        </button>
      </div>
    );
  }
  return (
    <div role="status" aria-label="Loading recent emails" className="nr-previews__loading">
      <div className="nr-skeleton__bar" style={{ width: '80%' }} />
      <div className="nr-skeleton__bar" style={{ width: '60%' }} />
    </div>
  );
}
