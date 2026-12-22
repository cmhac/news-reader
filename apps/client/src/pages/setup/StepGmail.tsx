import { Button } from '@news-reader/ui';
import type { Connection } from '../../auth/google';
import { notOwnGmailInSetup } from '../../auth/inviteOnly';

/** Step 3: connect Gmail, or see the address already connected (spec 062 FR-009). */
export function StepGmail({
  connection,
  onConnect,
  notOwn,
}: {
  connection: Connection | null;
  onConnect: () => void;
  /** Spec 096: the Gmail account picked wasn't the reader's own address. */
  notOwn?: { expected: string; picked: string } | null;
}) {
  return (
    <>
      <h1 className="nr-setup__title">Add your newsletters</h1>
      {connection ? (
        <p className="nr-setup__dek">
          <strong>{connection.email}</strong> is connected. Next, review your newsletters.
        </p>
      ) : (
        <div className="nr-setup__gmail">
          <p className="nr-setup__gmailtitle">Find the newsletters you already get</p>
          <p className="nr-setup__pointtext">
            News reader checks your last 30 days of Gmail for newsletters. You choose which ones to
            add.
          </p>
          <p className="nr-setup__fine">
            Until you approve a sender, News reader keeps only the subject and first line of its 5
            latest emails. Other mail is never stored.
          </p>
          {notOwn ? (
            <p role="alert" className="nr-message">
              <strong>Connect {notOwn.expected}</strong>{' '}
              {notOwnGmailInSetup(notOwn.expected, notOwn.picked)}
            </p>
          ) : null}
          <Button variant="primary" className="nr-setup__wide" onClick={onConnect}>
            Connect Gmail
          </Button>
        </div>
      )}
    </>
  );
}
