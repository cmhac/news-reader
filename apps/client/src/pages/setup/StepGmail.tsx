import { Button } from '@news-reader/ui';
import type { Connection } from '../../auth/google';

/** Step 3: connect Gmail, or see the address already connected (spec 062 FR-009). */
export function StepGmail({
  connection,
  onConnect,
}: {
  connection: Connection | null;
  onConnect: () => void;
}) {
  return (
    <>
      <h1 className="nr-setup__title">Add your newsletters</h1>
      {connection ? (
        <p className="nr-setup__dek">
          Gmail is connected: <strong>{connection.email}</strong>. Next, review the newsletters
          found there.
        </p>
      ) : (
        <div className="nr-setup__gmail">
          <p className="nr-setup__gmailtitle">Find the newsletters you already get</p>
          <p className="nr-setup__pointtext">
            The app looks through your last 30 days of Gmail for mail that looks like a newsletter.
            You decide which ones go in your feed.
          </p>
          <p className="nr-setup__fine">
            Until you approve a sender, the app keeps only the subject and first line of its 5
            latest emails. Other mail is never stored.
          </p>
          <Button variant="primary" className="nr-setup__wide" onClick={onConnect}>
            Connect Gmail
          </Button>
        </div>
      )}
    </>
  );
}
