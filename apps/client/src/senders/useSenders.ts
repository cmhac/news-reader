import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FeedError } from '../data/feedApi';
import type {
  ApprovalResult,
  GmailSenderMatch,
  NewsletterApi,
  Sender,
  SenderStatus,
} from '../data/sendersApi';
import { senderKey } from '../gmail/firstPass/runFirstPass';
import { announceFeedChanged } from '../feed/feedChanged';
import { UNDO_MS } from '../feed/useFeed';
import { senderName } from './labels';

export type Group = 'waiting' | 'approved' | 'rejected';

export const GROUP_STATUS: Record<Group, SenderStatus> = {
  waiting: 'pending',
  approved: 'approved',
  rejected: 'rejected',
};

export interface SendersMessage {
  text: string;
  error: boolean;
  /** Present while the change can still be undone. */
  undo?: () => void;
}

export interface Senders {
  status: 'loading' | 'ready' | 'error';
  /** Offline when the last failure was the network. */
  offline: boolean;
  groups: Record<Group, Sender[]>;
  /** Stored newsletters per approved sender. */
  stored: Record<string, number>;
  message: SendersMessage | null;
  /** Closes the message; the decision stays (spec 131). */
  dismissMessage: () => void;
  approve: (id: string) => void;
  /** Rejects a waiting or approved sender. An approved sender's stored mail is deleted (no Undo). */
  reject: (id: string) => void;
  /**
   * How many newsletters rejecting an approved sender deletes: the stored ones without the saved
   * ones, which stay. Null while either count is unknown.
   */
  deletedByReject: (id: string) => number | null;
  rejectAllWaiting: () => void;
  retry: () => void;
  /** Spec 095: whether the reader already has a sender with this address and name. */
  has: (address: string, name: string | null) => Sender | undefined;
  /** Spec 095: approve a sender found in Gmail, with Undo; then its last 30 days are fetched. */
  add: (match: Pick<GmailSenderMatch, 'address' | 'display_name'>) => void;
}

export interface SendersOptions {
  undoMs?: number;
  /** Told the waiting count after every change, so the navigation badge follows at once. */
  onWaitingChange?: (count: number) => void;
  /** Told when an approved sender was rejected, so the feed drops its newsletters. */
  onSenderRejected?: (id: string) => void;
}

export const APPROVED_NOTE =
  'Newsletters from the last 30 days will arrive within about 10 minutes';
/** Spec 089: while the app fetches a newly approved sender's mail. */
export const FETCHING_NOTE = 'Getting newsletters from the last 30 days…';

/** The notice when a quick fetch ends (spec 089 research R8); null says nothing new. */
export function fetchedText(name: string, result: ApprovalResult): string | null {
  if (result.reason === 'undone' || result.reason === 'rejected') return null;
  if (result.state !== 'done') return `${name} approved. ${APPROVED_NOTE}`;
  if (result.stored === 0) return `${name}: no newsletters in the last 30 days`;
  return `Added ${result.stored === 1 ? '1 newsletter' : `${result.stored} newsletters`} from ${name}`;
}
export const NOT_SAVED = 'Couldn’t save. Try again.';

/** Spec 095: the notice after Add. */
export const addedText = (name: string) =>
  `Added ${name}. Newsletters from the last 30 days are on the way.`;

const newest = (key: 'first_seen_at' | 'decided_at') => (a: Sender, b: Sender) =>
  (b[key] ?? '').localeCompare(a[key] ?? '') || a.id.localeCompare(b.id);

/** The senders screen: groups, optimistic decisions with Undo, the image setting and errors. */
export function useSenders(api: NewsletterApi, options: SendersOptions = {}): Senders {
  const { undoMs = UNDO_MS } = options;
  const [status, setStatus] = useState<Senders['status']>('loading');
  const [offline, setOffline] = useState(false);
  const [rows, setRows] = useState<Sender[]>([]);
  const [stored, setStored] = useState<Record<string, number>>({});
  const [saved, setSaved] = useState<Record<string, number>>({});
  const [message, setMessage] = useState<SendersMessage | null>(null);
  const [attempt, setAttempt] = useState(0);
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let live = true;
    setStatus('loading');
    api.list().then(
      async (list) => {
        if (!live) return;
        setRows(list);
        setStatus('ready');
        const approved = list.filter((s) => s.status === 'approved').map((s) => s.id);
        const [counts, kept] = await Promise.all([
          api.storedCounts(approved).catch(() => ({})),
          api.savedCounts(approved).catch(() => ({})),
        ]);
        if (!live) return;
        setStored(counts);
        setSaved(kept);
      },
      (error: unknown) => {
        if (!live) return;
        setOffline(error instanceof FeedError && error.offline);
        setStatus('error');
      },
    );
    return () => {
      live = false;
    };
  }, [api, attempt]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const show = useCallback(
    (next: SendersMessage | null) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      setMessage(next);
      if (next && !next.error) {
        timer.current = setTimeout(() => setMessage(null), undoMs);
      }
    },
    [undoMs],
  );

  const dismissMessage = useCallback(() => show(null), [show]);

  /** Sets statuses locally and reports the new waiting count. */
  const apply = useCallback((changes: Map<string, SenderStatus>) => {
    const decidedAt = new Date().toISOString();
    const next = rowsRef.current.map((s) => {
      const status = changes.get(s.id);
      return status && status !== s.status ? { ...s, status, decided_at: decidedAt } : s;
    });
    rowsRef.current = next;
    setRows(next);
    optionsRef.current.onWaitingChange?.(next.filter((s) => s.status === 'pending').length);
  }, []);

  const failed = useCallback(
    (previous: Map<string, SenderStatus>) => (error: unknown) => {
      apply(previous);
      setOffline(error instanceof FeedError && error.offline);
      show({ text: NOT_SAVED, error: true });
    },
    [apply, show],
  );

  /** Saves a status for some senders, with Undo back to what each had before. */
  const change = useCallback(
    (
      ids: string[],
      status: SenderStatus,
      text: string,
      save: () => Promise<unknown>,
      onUndo?: () => void,
    ) => {
      const previous = new Map(
        rowsRef.current.filter((s) => ids.includes(s.id)).map((s) => [s.id, s.status]),
      );
      apply(new Map(ids.map((id) => [id, status])));
      const undo = () => {
        onUndo?.();
        show(null);
        const back = new Map(previous);
        apply(back);
        const groups = new Map<SenderStatus, string[]>();
        for (const [id, was] of back) groups.set(was, [...(groups.get(was) ?? []), id]);
        Promise.all([...groups].map(([was, list]) => api.decide(list, was))).catch(
          failed(new Map(ids.map((id) => [id, status]))),
        );
      };
      show({ text, error: false, undo });
      save().catch(failed(previous));
      return undo;
    },
    [api, apply, failed, show],
  );

  /** Quick fetches running for approved senders, by sender id (spec 089). */
  const fetches = useRef(new Map<string, AbortController>());
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      // Leaving the page does not stop a fetch; it only stops its notices.
      live.current = false;
    };
  }, []);

  const fetchAfterApproval = useCallback(
    (sender: Sender, stop: AbortController, undo: () => void) => {
      const run = api.fetchOnApprove;
      if (!run || stop.signal.aborted) return;
      fetches.current.set(sender.id, stop);
      let announced = false;
      run(sender, stop.signal, () => {
        if (!announced) announceFeedChanged();
        announced = true;
      }).then(
        (result) => {
          if (fetches.current.get(sender.id) === stop) fetches.current.delete(sender.id);
          if (result.stored > 0) announceFeedChanged();
          if (!live.current) return;
          if (result.stored > 0)
            setStored((s) => ({ ...s, [sender.id]: (s[sender.id] ?? 0) + result.stored }));
          const text = fetchedText(senderName(sender), result);
          if (text && !stop.signal.aborted) show({ text, error: false, undo });
        },
        () => fetches.current.delete(sender.id),
      );
    },
    [api, show],
  );

  const find = (id: string) => rowsRef.current.find((s) => s.id === id);

  const approve = useCallback(
    (id: string) => {
      const sender = find(id);
      if (!sender) return;
      // Spec 089: the fetch starts as soon as the approval is saved; Undo stops it, and the
      // database deletes whatever it stored.
      const fetching = Boolean(api.fetchOnApprove);
      const stop = new AbortController();
      const undo = change(
        [id],
        'approved',
        `${senderName(sender)} approved. ${fetching ? FETCHING_NOTE : APPROVED_NOTE}`,
        () => api.decide([id], 'approved').then(() => fetchAfterApproval(sender, stop, undo)),
        () => {
          stop.abort('undone');
          setStored((s) => ({ ...s, [id]: 0 }));
        },
      );
    },
    [api, change, fetchAfterApproval],
  );

  const deletedByReject = useCallback(
    (id: string) => {
      const all = stored[id];
      const kept = saved[id];
      return all === undefined || kept === undefined ? null : Math.max(0, all - kept);
    },
    [saved, stored],
  );

  const reject = useCallback(
    (id: string) => {
      const sender = find(id);
      if (!sender) return;
      const name = senderName(sender);
      if (sender.status !== 'approved') {
        change([id], 'rejected', `${name} rejected`, () => api.decide([id], 'rejected'));
        return;
      }
      // Stored mail is deleted by the database at once: no Undo.
      fetches.current.get(id)?.abort('rejected');
      const previous = new Map([[id, sender.status]]);
      const count = deletedByReject(id);
      apply(new Map([[id, 'rejected']]));
      api.decide([id], 'rejected').then(() => {
        setStored((s) => ({ ...s, [id]: saved[id] ?? 0 }));
        optionsRef.current.onSenderRejected?.(id);
        show({
          text:
            count === null
              ? `Rejected ${name}. Its newsletters were deleted, except any you saved.`
              : count === 0
                ? `Rejected ${name}`
                : `Rejected ${name} and deleted ${count === 1 ? '1 newsletter' : `${count} newsletters`}`,
          error: false,
        });
      }, failed(previous));
    },
    [api, apply, change, deletedByReject, failed, saved, show],
  );

  const rejectAllWaiting = useCallback(() => {
    const ids = rowsRef.current.filter((s) => s.status === 'pending').map((s) => s.id);
    if (ids.length === 0) return;
    const text = `${ids.length === 1 ? '1 sender' : `${ids.length} senders`} rejected`;
    change(ids, 'rejected', text, () => api.rejectAllWaiting(ids));
  }, [api, change]);

  const has = useCallback(
    (address: string, name: string | null) => {
      const key = senderKey(address, name);
      return rowsRef.current.find((s) => senderKey(s.address, s.display_name) === key);
    },
    // Rows in the dependencies: callers re-render with the new answer after a change.
    [rows],
  );

  const add = useCallback(
    (match: Pick<GmailSenderMatch, 'address' | 'display_name'>) => {
      const save = api.add;
      if (!save) return;
      const before = has(match.address, match.display_name);
      const previous = before?.status;
      const stop = new AbortController();
      let saved: Sender | null = null;
      const takeBack = (row: Sender) => {
        if (previous) {
          apply(new Map([[row.id, previous]]));
          api.decide([row.id], previous).catch(failed(new Map([[row.id, 'approved']])));
          return;
        }
        const next = rowsRef.current.filter((s) => s.id !== row.id);
        rowsRef.current = next;
        setRows(next);
        api.undoAdd?.(row.id).then(
          (done) => {
            if (!done) show({ text: NOT_SAVED, error: true });
          },
          () => show({ text: NOT_SAVED, error: true }),
        );
      };
      const undo = () => {
        stop.abort('undone');
        show(null);
        if (saved) takeBack(saved);
      };
      show({ text: addedText(match.display_name || match.address), error: false, undo });
      save(match).then(
        (row) => {
          saved = row;
          if (stop.signal.aborted) {
            takeBack(row);
            return;
          }
          const next = [...rowsRef.current.filter((s) => s.id !== row.id), row];
          rowsRef.current = next;
          setRows(next);
          optionsRef.current.onWaitingChange?.(next.filter((s) => s.status === 'pending').length);
          fetchAfterApproval(row, stop, undo);
        },
        (error: unknown) => {
          setOffline(error instanceof FeedError && error.offline);
          show({ text: NOT_SAVED, error: true });
        },
      );
    },
    [api, apply, failed, fetchAfterApproval, has, show],
  );

  const groups = useMemo(
    () => ({
      waiting: rows.filter((s) => s.status === 'pending').sort(newest('first_seen_at')),
      approved: rows.filter((s) => s.status === 'approved').sort(newest('decided_at')),
      rejected: rows.filter((s) => s.status === 'rejected').sort(newest('decided_at')),
    }),
    [rows],
  );

  return {
    status,
    offline,
    groups,
    stored,
    message,
    dismissMessage,
    approve,
    reject,
    deletedByReject,
    rejectAllWaiting,
    retry: () => setAttempt((n) => n + 1),
    has,
    add,
  };
}
