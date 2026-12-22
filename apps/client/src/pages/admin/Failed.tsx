import { Button, ErrorState } from '@news-reader/ui';

/** "Couldn’t load runs" with Try again (spec 078 empty and error states). */
export function Failed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <ErrorState
      tone="inline"
      title={`Couldn’t load ${what}`}
      actions={<Button onClick={onRetry}>Try again</Button>}
    />
  );
}
