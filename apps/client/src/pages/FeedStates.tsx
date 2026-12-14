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

export function FeedEmpty({ since, onCheck }: { since: Date; onCheck: () => void }) {
  const when = ` since ${clockTime(since)}`;
  return (
    <EmptyState
      title="That is everything."
      body={`Nothing has come in${when}. New items show here when they arrive.`}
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
  hasNewsletters,
  onSources,
  onSetup,
}: {
  hasNewsletters: boolean;
  onSources: () => void;
  onSetup: () => void;
}) {
  return (
    <EmptyState
      title="Your feed is empty"
      body={
        hasNewsletters
          ? 'You haven’t chosen any news outlets yet.'
          : 'You haven’t chosen any news outlets or approved any newsletters yet.'
      }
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
      title={`Nothing from ${name} yet.`}
      body="Its newest items will show here when they arrive."
      actions={<Button onClick={onAll}>All sources</Button>}
    />
  );
}

export function FeedFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <ErrorState
      title="The feed did not load."
      body="The server did not answer. Your items are safe."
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
      You are offline. Loaded items still open; read marks save when you are back.
    </div>
  );
}
