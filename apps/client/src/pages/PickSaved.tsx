import { Button, CheckIcon, FeedItem } from '@news-reader/ui';
import { useState } from 'react';
import type { FeedApi } from '../data/feedApi';
import { useSaved } from '../feed/useSaved';
import { FeedFailed, FeedSkeleton } from './FeedStates';

export const addLabel = (n: number) => `Add ${n} ${n === 1 ? 'item' : 'items'}`;

export interface PickSavedProps {
  feed: FeedApi;
  name: string;
  /** Items already in the collection: shown ticked and fixed. */
  already: ReadonlySet<string>;
  busy?: boolean;
  /** Adding failed: what to tell the reader. */
  alert?: string | null;
  onAdd: (ids: string[]) => void;
  onCancel: () => void;
}

/** Add saved items (spec 110 FR-010): pick several from All and add them in one step. */
export function PickSaved({
  feed,
  name,
  already,
  busy = false,
  alert = null,
  onAdd,
  onCancel,
}: PickSavedProps) {
  const saved = useSaved(feed);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const flip = (id: string, on: boolean) =>
    setChosen((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  let body;
  if (saved.status === 'loading') body = <FeedSkeleton />;
  else if (saved.status === 'error') body = <FeedFailed onRetry={saved.retry} />;
  else if (saved.items.length === 0) body = <p className="nr-feed__end">Nothing is saved yet.</p>;
  else
    body = (
      <>
        {saved.items.map((item) => {
          const fixed = already.has(item.id);
          const on = fixed || chosen.has(item.id);
          return (
            <div key={item.id} className="nr-pick__row" data-row={item.id}>
              <label className="nr-pick__label">
                <input
                  type="checkbox"
                  className="nr-pick__input"
                  checked={on}
                  disabled={fixed || busy}
                  aria-label={
                    fixed ? `${item.model.headline} (already in ${name})` : item.model.headline
                  }
                  onChange={(e) => flip(item.id, e.target.checked)}
                />
                <span className="nr-check" aria-hidden="true">
                  {on ? <CheckIcon /> : null}
                </span>
              </label>
              <FeedItem
                {...item.model}
                read={false}
                onOpen={() => (fixed || busy ? undefined : flip(item.id, !chosen.has(item.id)))}
              />
            </div>
          );
        })}
        {saved.hasMore ? (
          <div className="nr-feed__more">
            <Button onClick={() => void saved.loadMore()} disabled={saved.loadingMore}>
              {saved.loadingMore ? 'Loading…' : 'Show older items'}
            </Button>
          </div>
        ) : null}
      </>
    );

  return (
    <section className="nr-feed__list" aria-label={`Add to ${name}`}>
      <header className="nr-feed__header">
        <div className="nr-feed__row">
          <h1 className="nr-feed__title">Add to {name}</h1>
        </div>
        <div className="nr-feed__row nr-feed__meta">
          <span>Choose from All</span>
        </div>
      </header>
      <div className="nr-feed__scroll">
        {alert ? (
          <p role="alert" className="nr-message">
            {alert}
          </p>
        ) : null}
        {body}
      </div>
      <div className="nr-pickbar">
        <Button onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <span role="status">{chosen.size} chosen</span>
        <Button
          variant="primary"
          disabled={chosen.size === 0 || busy}
          onClick={() => onAdd([...chosen])}
        >
          {busy ? 'Adding…' : addLabel(chosen.size)}
        </Button>
      </div>
    </section>
  );
}
