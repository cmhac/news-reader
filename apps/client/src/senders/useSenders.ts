import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FeedError } from '../data/feedApi';
import type { NewsletterApi, Sender, SenderStatus } from '../data/sendersApi';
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
  approve: (id: string) => void;
  /** Rejects a waiting or approved sender. An approved sender's stored mail is deleted (no Undo). */
  reject: (id: string) => void;
  rejectAllWaiting: () => void;
  setAlwaysLoad: (id: string, on: boolean) => void;
  retry: () => void;
}

export interface SendersOptions {
  undoMs?: number;
  /** Told the waiting count after every change, so the navigation badge follows at once. */
  onWaitingChange?: (count: number) => void;
  /** Told when an approved sender was rejected, so the feed drops its newsletters. */
  onSenderRejected?: (id: string) => void;
}

export const APPROVED_NOTE =
  'Its newsletters from the last 30 days arrive after the next Gmail check, within about 10 minutes.';
export const NOT_SAVED = 'That change was not saved. Try again.';

const newest = (key: 'first_seen_at' | 'decided_at') => (a: Sender, b: Sender) =>
  (b[key] ?? '').localeCompare(a[key] ?? '') || a.id.localeCompare(b.id);

/** The senders screen: groups, optimistic decisions with Undo, the image setting and errors. */
export function useSenders(api: NewsletterApi, options: SendersOptions = {}): Senders {
  const { undoMs = UNDO_MS } = options;
  const [status, setStatus] = useState<Senders['status']>('loading');
  const [offline, setOffline] = useState(false);
  const [rows, setRows] = useState<Sender[]>([]);
  const [stored, setStored] = useState<Record<string, number>>({});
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
        const counts = await api.storedCounts(approved).catch(() => ({}));
        if (live) setStored(counts);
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
    (ids: string[], status: SenderStatus, text: string, save: () => Promise<unknown>) => {
      const previous = new Map(
        rowsRef.current.filter((s) => ids.includes(s.id)).map((s) => [s.id, s.status]),
      );
      apply(new Map(ids.map((id) => [id, status])));
      const undo = () => {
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
    },
    [api, apply, failed, show],
  );

  const find = (id: string) => rowsRef.current.find((s) => s.id === id);

  const approve = useCallback(
    (id: string) => {
      const sender = find(id);
      if (!sender) return;
      change([id], 'approved', `${senderName(sender)} approved. ${APPROVED_NOTE}`, () =>
        api.decide([id], 'approved'),
      );
    },
    [api, change],
  );

  const reject = useCallback(
    (id: string) => {
      const sender = find(id);
      if (!sender) return;
      const name = senderName(sender);
      if (sender.status !== 'approved') {
        change([id], 'rejected', `${name} rejected.`, () => api.decide([id], 'rejected'));
        return;
      }
      // Stored mail is deleted by the database at once: no Undo.
      const previous = new Map([[id, sender.status]]);
      const count = stored[id];
      apply(new Map([[id, 'rejected']]));
      api.decide([id], 'rejected').then(() => {
        setStored((s) => ({ ...s, [id]: 0 }));
        optionsRef.current.onSenderRejected?.(id);
        show({
          text:
            count === undefined
              ? `${name} rejected. Its stored newsletters were deleted.`
              : `${name} rejected. ${count === 1 ? '1 newsletter' : `${count} newsletters`} deleted.`,
          error: false,
        });
      }, failed(previous));
    },
    [api, apply, change, failed, show, stored],
  );

  const rejectAllWaiting = useCallback(() => {
    const ids = rowsRef.current.filter((s) => s.status === 'pending').map((s) => s.id);
    if (ids.length === 0) return;
    const text = `${ids.length === 1 ? '1 sender' : `${ids.length} senders`} rejected`;
    change(ids, 'rejected', text, () => api.rejectAllWaiting(ids));
  }, [api, change]);

  const setAlwaysLoad = useCallback(
    (id: string, on: boolean) => {
      const put = (value: boolean) => {
        const next = rowsRef.current.map((s) =>
          s.id === id ? { ...s, always_load_remote_images: value } : s,
        );
        rowsRef.current = next;
        setRows(next);
      };
      put(on);
      api.setAlwaysLoad(id, on).catch((error: unknown) => {
        put(!on);
        setOffline(error instanceof FeedError && error.offline);
        show({ text: NOT_SAVED, error: true });
      });
    },
    [api, show],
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
    approve,
    reject,
    rejectAllWaiting,
    setAlwaysLoad,
    retry: () => setAttempt((n) => n + 1),
  };
}
