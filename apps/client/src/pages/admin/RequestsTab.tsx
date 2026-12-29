import { useCallback, useEffect, useState } from 'react';
import { groupRequests, STATUS_LABEL, type RequestGroup } from '../../data/outletRequest';
import type { ReadyState } from '../../shell/AppContext';
import { useRequests } from '../../shell/useRequestCount';
import { FeedSkeleton } from '../FeedStates';
import { Failed } from './Failed';
import { FoundSites } from './FoundSites';
import { RequestsList } from './RequestsList';

/** Readers' outlet requests, moved here from Sources (spec 078 US4). */
export function RequestsTab({ app, say }: { app: ReadyState; say: (message: string) => void }) {
  const { catalogue } = app;
  const { set } = useRequests();
  const [groups, setGroups] = useState<RequestGroup[] | null | 'error'>(null);
  const [answering, setAnswering] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const load = useCallback(
    () =>
      catalogue.adminRequests().then(
        (rows) => {
          const grouped = groupRequests(rows);
          setGroups(grouped);
          set(grouped.length);
        },
        () => setGroups('error'),
      ),
    [catalogue, set],
  );
  useEffect(() => {
    void load();
  }, [load]);

  const answer = async (group: RequestGroup, status: 'added' | 'not_added') => {
    setAnswering(group.domain);
    setProblem(null);
    try {
      const count = await catalogue.answerRequests(group.domain, status);
      say(
        `${group.domain}: ${count === 1 ? '1 request' : `${count} requests`} marked ${STATUS_LABEL[status]}`,
      );
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      await load();
      setAnswering(null);
    }
  };

  return (
    <>
      <p className="nr-page__intro">Add the outlet under Outlets, then mark it Added</p>
      {problem ? (
        <p role="alert" className="nr-message">
          {problem}
        </p>
      ) : null}
      {groups === null ? <FeedSkeleton /> : null}
      {groups === 'error' ? <Failed what="requests" onRetry={() => void load()} /> : null}
      {Array.isArray(groups) ? (
        <RequestsList
          groups={groups}
          busy={answering}
          onAnswer={(group, status) => void answer(group, status)}
        />
      ) : null}
      <FoundSites api={app.adminApi} say={say} />
    </>
  );
}
