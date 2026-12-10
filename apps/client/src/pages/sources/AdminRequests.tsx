import { Button } from '@news-reader/ui';
import type { RequestGroup, RequestStatus } from '../../data/outletRequest';
import { when } from './health';

export interface AdminRequestsProps {
  groups: RequestGroup[];
  /** The website being answered, while its answer is saved. */
  busy: string | null;
  onAnswer: (group: RequestGroup, status: Exclude<RequestStatus, 'waiting'>) => void;
  now?: Date;
}

/** "2 readers asked: a@x, today 9:40 AM; b@y, Dec 9, 3:10 PM" or "a@x, today 9:40 AM". */
export function whoAsked(group: RequestGroup, now: Date): string {
  const each = group.askers.map((a) => {
    const at = when(a.at, now);
    return `${a.email}, ${/^\d/.test(at) ? `today ${at}` : at}`;
  });
  return group.askers.length > 1
    ? `${group.askers.length} readers asked: ${each.join('; ')}`
    : each.join('; ');
}

/** The administrator's waiting requests on Sources; not shown when there are none. */
export function AdminRequests({ groups, busy, onAnswer, now = new Date() }: AdminRequestsProps) {
  if (groups.length === 0) return null;
  return (
    <section aria-labelledby="nr-group-requests">
      <h2 className="nr-label" id="nr-group-requests">
        Requests · {groups.length} waiting
      </h2>
      {groups.map((group) => {
        const label = group.names.join(' / ');
        const saving = busy === group.domain;
        return (
          <div
            key={group.domain}
            className="nr-asked"
            role="group"
            aria-label={`Request: ${label}`}
          >
            <p className="nr-asked__name">{label}</p>
            <p className="nr-asked__site">{group.domain}</p>
            {group.notes.map((note) => (
              <p key={note} className="nr-asked__note">
                “{note}”
              </p>
            ))}
            <p className="nr-asked__who">{whoAsked(group, now)}</p>
            <div className="nr-actions">
              <Button disabled={busy !== null} onClick={() => onAnswer(group, 'added')}>
                {saving ? 'Saving…' : 'Added'}
              </Button>
              <Button disabled={busy !== null} onClick={() => onAnswer(group, 'not_added')}>
                Not added
              </Button>
            </div>
          </div>
        );
      })}
      <p className="nr-asked__hint">
        Add the outlet with the command-line tool, then mark it Added.
      </p>
    </section>
  );
}
