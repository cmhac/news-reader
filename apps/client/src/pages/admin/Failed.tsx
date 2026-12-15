import { Button, ErrorState } from '@news-reader/ui';

/** "Couldn't load runs. Check your connection." with Try again (spec 078 empty and error states). */
export function Failed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <ErrorState
      tone="inline"
      title="Could not load"
      body={`Couldn’t load ${what}. Check your connection.`}
      actions={<Button onClick={onRetry}>Try again</Button>}
    />
  );
}
