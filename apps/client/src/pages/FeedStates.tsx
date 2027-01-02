import { Button, EmptyState, ErrorState } from '@news-reader/ui';
import { clockTime } from '../feed/model';

/** Drawn while the first page loads, so the reader never sees an empty feed flash. */
export function FeedSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the feed" role="status">
      <div className="nr-skeleton__block" />
      <div className="nr-skeleton__bar" style={{ width: '40%' }} />
      <div className="nr-skeleton__bar" style={{ width: '90%' }} />
      <div className="nr-skeleton__bar" style={{ width: '75%' }} />
    </div>
  );
}

export function FeedEmpty({
  since,
  topic,
  onCheck,
}: {
  since: Date;
  /** The open topic's name: a topic with no items may never have had any (spec 121). */
  topic: string | null;
  onCheck: () => void;
}) {
  return (
    <EmptyState
      title={topic ? `No items in ${topic} right now` : `Nothing new since ${clockTime(since)}`}
      actions={
        <Button variant="primary" onClick={onCheck}>
          Check now
        </Button>
      }
    />
  );
}

/** No outlet chosen and nothing came in (spec 062 FR-005). */
export function NothingChosen({
  onSources,
  onSetup,
}: {
  onSources: () => void;
  onSetup: () => void;
}) {
  return (
    <EmptyState
      title="Your feed is empty"
      actions={
        <>
          <Button variant="primary" onClick={onSources}>
            Choose outlets in Sources
          </Button>
          <Button onClick={onSetup}>Run setup again</Button>
        </>
      }
    />
  );
}

export function FilteredEmpty({ name, onAll }: { name: string; onAll: () => void }) {
  return (
    <EmptyState
      title={`Nothing from ${name} yet`}
      actions={<Button onClick={onAll}>All sources</Button>}
    />
  );
}

export function FeedFailed({
  title = 'Couldn’t load your feed',
  onRetry,
}: {
  title?: string;
  onRetry: () => void;
}) {
  return (
    <ErrorState
      title={title}
      actions={
        <Button variant="primary" onClick={onRetry}>
          Try again
        </Button>
      }
    />
  );
}

export function OfflineNotice() {
  return (
    <div role="status" className="nr-offline">
      You’re offline. You can still open loaded items.
    </div>
  );
}
