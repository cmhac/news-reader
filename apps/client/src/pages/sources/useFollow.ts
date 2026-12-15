import { useCallback, useState } from 'react';
import type { CatalogueApi, Outlet } from '../../data/catalogueApi';

const NOT_SAVED = 'The change was not saved. Try again.';

export interface Follow {
  following: (id: string) => boolean;
  busy: (id: string) => boolean;
  /** Starts from the ids the reader follows. */
  reset: (ids: Set<string>) => void;
  /** Follows or stops following at once; a failed save puts the button back with an alert. */
  toggle: (outlet: Outlet) => Promise<void>;
  status: string | null;
  problem: string | null;
}

/** Following outlets from Discover and the preview (spec 084 FR-005, FR-007). */
export function useFollow(catalogue: CatalogueApi): Follow {
  const [ids, setIds] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const mark = (id: string, on: boolean) =>
    setIds((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const save = (id: string, on: boolean) =>
    setSaving((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const reset = useCallback((next: Set<string>) => setIds(new Set(next)), []);

  const toggle = async (outlet: Outlet) => {
    const on = !ids.has(outlet.id);
    mark(outlet.id, on);
    save(outlet.id, true);
    setProblem(null);
    try {
      await catalogue.setChosen(outlet.id, on);
      setStatus(on ? `${outlet.name} is in your feed.` : `${outlet.name} is out of your feed.`);
    } catch (error) {
      mark(outlet.id, !on);
      setStatus(null);
      setProblem((error as Error).message || NOT_SAVED);
    } finally {
      save(outlet.id, false);
    }
  };

  return {
    following: (id) => ids.has(id),
    busy: (id) => saving.has(id),
    reset,
    toggle,
    status,
    problem,
  };
}
