import { ErrorState } from '@news-reader/ui';

/** Shown when a production build has no backend configuration. */
export function ConfigError({ message }: { message: string }) {
  return (
    <main className="nr-app__center">
      <div role="alert">
        <ErrorState title="News reader isn’t set up" body={message} />
      </div>
    </main>
  );
}
