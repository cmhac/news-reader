import { Button } from '@news-reader/ui';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { BackButton } from '../../nav/BackButton';
import type { CatalogueApi, Outlet } from '../../data/catalogueApi';
import {
  bareDomain,
  checkRequest,
  LIMITS,
  STATUS_LABEL,
  type MyRequest,
} from '../../data/outletRequest';

export interface RequestOutletProps {
  catalogue: CatalogueApi;
  /** Opens a listed outlet's own feed when the reader asks for one that is already there. */
  onOpenOutlet: (outlet: Outlet) => void;
  onBack: () => void;
  /** The name typed on Discover's search, if it found nothing (spec 084). */
  initialName?: string;
  /** The name of the back arrow, and of the button once a request is sent, such as "Back to Discover". */
  backLabel?: string;
  now?: () => Date;
}

/** "today" for today, otherwise "Dec 8". */
export function sentOn(iso: string, now: Date): string {
  const date = new Date(iso);
  if (date.toDateString() === now.toDateString()) return 'today';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** A reader asks for a missing outlet. Outlets are only ever added by us, with the CLI. */
export function RequestOutlet({
  catalogue,
  onOpenOutlet,
  onBack,
  initialName = '',
  backLabel = 'Back to Sources',
  now = () => new Date(),
}: RequestOutletProps) {
  const [name, setName] = useState(initialName);
  const [website, setWebsite] = useState('');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [listed, setListed] = useState<Outlet | null>(null);
  const [mine, setMine] = useState<MyRequest[] | null>(null);
  const field = useRef<HTMLInputElement>(null);

  const load = useCallback(
    () =>
      catalogue.myRequests().then(
        (rows) => setMine(rows),
        () => setMine([]),
      ),
    [catalogue],
  );

  useEffect(() => {
    field.current?.focus();
    void load();
  }, [load]);

  const send = async (event?: FormEvent) => {
    event?.preventDefault();
    setSent(null);
    setListed(null);
    const wrong = checkRequest(name, website, note);
    if (wrong) {
      setError(wrong);
      return;
    }
    setError(null);
    setSending(true);
    try {
      await catalogue.requestOutlet(name.trim(), website.trim(), note.trim());
      setSent(`Request sent. We’ll look at adding ${name.trim()}.`);
      setName('');
      setWebsite('');
      setNote('');
      await load();
    } catch (err) {
      setError((err as Error).message);
      const domain = bareDomain(website);
      const outlets = await catalogue.outlets().catch(() => [] as Outlet[]);
      setListed(outlets.find((o) => bareDomain(o.domain) === domain) ?? null);
    } finally {
      setSending(false);
    }
  };

  const today = now();
  return (
    <section
      aria-labelledby="nr-request-title"
      className="nr-add nr-request"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onBack();
      }}
    >
      <BackButton label={backLabel} onClick={onBack} />
      <h1 className="nr-page__title" id="nr-request-title">
        Request an outlet
      </h1>
      <p className="nr-page__intro">Which news site should we add? We review each request.</p>
      {sent ? (
        <p role="status" className="nr-message">
          {sent}
        </p>
      ) : null}
      <form onSubmit={(e) => void send(e)} noValidate>
        <label className="nr-field" htmlFor="nr-request-name">
          Outlet name
        </label>
        <input
          ref={field}
          id="nr-request-name"
          className="nr-input"
          value={name}
          maxLength={LIMITS.name}
          onChange={(e) => setName(e.target.value)}
        />
        <label className="nr-field" htmlFor="nr-request-site">
          Website
        </label>
        <input
          id="nr-request-site"
          className="nr-input"
          value={website}
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={LIMITS.website}
          aria-describedby="nr-request-site-hint"
          onChange={(e) => setWebsite(e.target.value)}
        />
        <p className="nr-field__hint" id="nr-request-site-hint">
          Such as houstonchronicle.com
        </p>
        <label className="nr-field" htmlFor="nr-request-note">
          Note (optional)
        </label>
        <textarea
          id="nr-request-note"
          className="nr-input nr-request__note"
          rows={3}
          value={note}
          maxLength={LIMITS.note}
          onChange={(e) => setNote(e.target.value)}
        />
        {error ? (
          <div role="alert" className="nr-message">
            <p className="nr-request__error">{error}</p>
            {listed ? (
              <Button onClick={() => onOpenOutlet(listed)}>Open {listed.name}</Button>
            ) : null}
          </div>
        ) : null}
        <div className="nr-actions">
          <Button variant="primary" type="submit" disabled={sending}>
            {sending ? 'Sending…' : 'Send request'}
          </Button>
          <Button onClick={onBack}>{sent ? backLabel : 'Cancel'}</Button>
        </div>
      </form>
      {mine && mine.length > 0 ? (
        <section aria-labelledby="nr-request-mine">
          <h2 className="nr-label" id="nr-request-mine">
            Your requests
          </h2>
          <ul className="nr-request__list">
            {mine.map((r) => (
              <li key={r.id} className="nr-request__mine">
                <span className="nr-request__what">
                  <span className="nr-request__name">{r.name}</span>
                  <span className="nr-request__meta">
                    {r.domain} · sent {sentOn(r.createdAt, today)}
                  </span>
                </span>
                <span
                  className={`nr-request__status${r.status === 'not_added' ? ' nr-request__status--quiet' : ''}`}
                >
                  {STATUS_LABEL[r.status]}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </section>
  );
}
