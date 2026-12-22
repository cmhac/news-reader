import { Button, ImageOffIcon } from '@news-reader/ui';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { SharedNewsletter } from '../data/shareApi';
import { prepareNewsletter } from '../feed/newsletterHtml';
import { useFrameMode } from '../feed/useFrameMode';
import { useTextSize } from '../settings/useTextSize';
import { useApp } from '../shell/AppContext';
import { useWide } from '../shell/useWide';
import { FeedSkeleton } from './FeedStates';
import { LETTER_SANDBOX } from './Letter';
import './public.css';
import './sharedLetter.css';

export const SHARED_GONE = 'This newsletter is no longer shared.';
export const SHARED_GONE_BODY = 'The link may have been turned off by the person who shared it.';
export const SHARED_FAILED = 'This newsletter could not be loaded.';
export const SHARED_IMAGES = 'Images are hidden so the sender cannot track this visit.';
export const SHARED_FOOTER =
  "Personal links, the footer and the reader's email address were removed.";

const LONG_DATE = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});

type State =
  | { kind: 'loading' }
  | { kind: 'failed' }
  | { kind: 'gone' }
  | { kind: 'shown'; letter: SharedNewsletter };

/** Asks search engines, archives and the newsletter's links not to keep or learn this address (FR-025). */
function useNoIndex() {
  useEffect(() => {
    const added = [
      ['robots', 'noindex,noarchive'],
      ['referrer', 'no-referrer'],
    ].map(([name, content]) => {
      const meta = document.createElement('meta');
      meta.name = name as string;
      meta.content = content as string;
      document.head.appendChild(meta);
      return meta;
    });
    return () => added.forEach((meta) => meta.remove());
  }, []);
}

/**
 * The public page of a shared newsletter (spec 057): no sign-in, no app navigation. The server has
 * already removed the reader's addresses, personal links, the footer and tracking pixels; here the
 * newsletter is sanitised again and shown in a sandboxed frame with remote images off per visit.
 */
export function SharedLetter() {
  const { token = '' } = useParams();
  const app = useApp();
  const wide = useWide();
  const frame = useFrameMode();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [images, setImages] = useState(false);
  useNoIndex();

  useEffect(() => {
    if (app.kind !== 'ready') {
      setState({ kind: 'failed' });
      return;
    }
    let live = true;
    setState({ kind: 'loading' });
    app.shares.shared(token).then(
      (letter) => live && setState(letter ? { kind: 'shown', letter } : { kind: 'gone' }),
      () => live && setState({ kind: 'failed' }),
    );
    return () => {
      live = false;
    };
  }, [app, token, attempt]);

  // Spec 114: the email shows as sent; only the app's own words follow this device's size.
  const { scale } = useTextSize();
  const letter = state.kind === 'shown' ? state.letter : null;
  const prepared = useMemo(
    () =>
      letter
        ? prepareNewsletter(letter.html, {
            mode: frame,
            images: images ? 'load' : 'hide',
            narrow: !wide,
            uiScale: scale,
          })
        : null,
    [letter, frame, images, wide, scale],
  );

  let body;
  if (state.kind === 'loading') {
    body = (
      <div className="nr-shared__state" aria-busy="true">
        <FeedSkeleton />
      </div>
    );
  } else if (state.kind === 'failed') {
    body = (
      <div className="nr-shared__state">
        <h1 className="nr-shared__title">{SHARED_FAILED}</h1>
        <Button onClick={() => setAttempt((n) => n + 1)}>Try again</Button>
      </div>
    );
  } else if (state.kind === 'gone' || !prepared || !letter) {
    body = (
      <div className="nr-shared__state">
        <h1 className="nr-shared__title">{SHARED_GONE}</h1>
        <p className="nr-public__dek">{SHARED_GONE_BODY}</p>
      </div>
    );
  } else {
    body = (
      <>
        <div className="nr-shared__head">
          <p className="nr-shared__sender">{letter.senderName}</p>
          {letter.sentAt ? (
            <time className="nr-shared__date" dateTime={letter.sentAt}>
              {LONG_DATE.format(new Date(letter.sentAt))}
            </time>
          ) : null}
          <h1 className="nr-shared__subject">{letter.subject}</h1>
        </div>
        {!images && prepared.hiddenImages > 0 ? (
          <div role="region" aria-label="Remote images hidden" className="nr-images-banner">
            <span className="nr-images-banner__text">
              <ImageOffIcon />
              {SHARED_IMAGES}
            </span>
            <span className="nr-images-banner__actions">
              <Button onClick={() => setImages(true)}>Load images</Button>
            </span>
          </div>
        ) : null}
        {/* A new frame per content, so loading images adds no history step (spec 068). */}
        <iframe
          key={prepared.html}
          title={`Newsletter: ${letter.subject}`}
          className="nr-shared__frame"
          sandbox={LETTER_SANDBOX}
          referrerPolicy="no-referrer"
          srcDoc={prepared.html}
        />
      </>
    );
  }

  return (
    <div className="nr-public nr-shared">
      <header className="nr-public__bar">
        <Link to="/" className="nr-public__wordmark">
          News reader
        </Link>
        <span className="nr-shared__label">Shared newsletter</span>
      </header>
      <main className="nr-shared__main">{body}</main>
      <footer className="nr-public__footer nr-shared__footer">
        <p className="nr-shared__note">
          Shared from{' '}
          <Link to="/" className="nr-public__link">
            News reader
          </Link>
          . {SHARED_FOOTER}
        </p>
      </footer>
    </div>
  );
}
