import { Button } from '@news-reader/ui';
import type { Account } from '../../data/catalogueApi';
import { failureLine, healthLine, PROOF, when } from './health';

export interface AccountCardProps {
  account: Account;
  now?: Date;
  /** The action running on this account, shown as progress. */
  busy: 'pause' | 'resume' | 'check' | null;
  onSetActive: (active: boolean) => void;
  onRemove: () => void;
  onCheck: () => void;
}

/** One Bluesky account under an outlet: handle, proof, reading health and its actions. */
export function AccountCard({
  account,
  now,
  busy,
  onSetActive,
  onRemove,
  onCheck,
}: AccountCardProps) {
  const failure = failureLine(account, now);
  const changed = account.handleMismatchSince;
  return (
    <div className="nr-account" aria-label={`@${account.handle}`} role="group">
      <div className="nr-account__head">
        <span className="nr-account__handle">@{account.handle}</span>
        <span className="nr-account__state">{account.active ? 'Active' : 'Paused'}</span>
      </div>
      <p className="nr-account__line">Proof: {PROOF[account.evidence]}</p>
      <p className="nr-account__line">{healthLine(account, now)}</p>
      {failure ? <p className="nr-problem">{failure}</p> : null}
      {changed ? (
        <p className="nr-problem">
          Handle changed: it no longer points at this account (noticed {when(changed, now)}).
        </p>
      ) : null}
      <div className="nr-actions">
        {changed ? (
          <Button variant="primary" disabled={busy !== null} onClick={onCheck}>
            {busy === 'check' ? 'Checking…' : 'Check handle'}
          </Button>
        ) : (
          <Button disabled={busy !== null} onClick={() => onSetActive(!account.active)}>
            {busy === 'pause'
              ? 'Pausing…'
              : busy === 'resume'
                ? 'Resuming…'
                : account.active
                  ? 'Pause'
                  : 'Resume'}
          </Button>
        )}
        <Button disabled={busy !== null} onClick={onRemove}>
          Remove
        </Button>
      </div>
    </div>
  );
}
