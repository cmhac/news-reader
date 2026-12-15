import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { CatalogueApi } from '../data/catalogueApi';
import { groupRequests } from '../data/outletRequest';

/** Keeps the number of outlets readers are waiting for, for administrators only (spec 078).
 * Checked when the app starts and after each answer; a failed check keeps the last number. */
export function useRequestCount(catalogue: CatalogueApi | null, admin: boolean) {
  const [count, setCount] = useState(0);
  const check = useCallback(() => {
    if (!catalogue || !admin) {
      setCount(0);
      return;
    }
    catalogue.adminRequests().then(
      (rows) => setCount(groupRequests(rows).length),
      () => undefined,
    );
  }, [catalogue, admin]);
  useEffect(check, [check]);
  return [count, setCount] as const;
}

export interface RequestCount {
  count: number;
  /** Lets the Requests tab set the badge at once after an answer. */
  set: (count: number) => void;
}

export const RequestCountContext = createContext<RequestCount>({
  count: 0,
  set: () => undefined,
});

export const useRequests = () => useContext(RequestCountContext);
