import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { DEFAULT_STATE, type AlertChoices, type AlertsApi, type AlertsState } from './alertsApi';
import type { DeviceAdapter, BadgeSupport, DeviceSupport } from './device';

/** Everything the alert screens read and do (contracts/client.md `useAlerts`). */
export interface Alerts {
  loaded: boolean;
  state: AlertsState;
  /** What this device can do; null until known. */
  support: DeviceSupport | null;
  /** This device is turned on for alerts. */
  registered: boolean;
  badgeSupport: BadgeSupport;
  /** A save or answer failed; cleared by the next one that works. */
  failed: boolean;
  save(choices: AlertChoices): Promise<void>;
  answer(choices: AlertChoices): Promise<void>;
  /** Asks this device's permission: call only from a tap. */
  enableDevice(): Promise<'granted' | 'denied'>;
  disableDevice(): Promise<void>;
  setBadge(count: number): Promise<void>;
}

const AlertsContext = createContext<Alerts | null>(null);

/** Null outside a signed-in app (and in screens tested without alerts). */
export const useAlertsContext = (): Alerts | null => useContext(AlertsContext);
export const AlertsProvider = AlertsContext.Provider;

/**
 * Loads the reader's alert choices and this device's support once per app start, and refreshes
 * this device's registration (re-registers when allowed, removes the row when permission was
 * taken back).
 */
export function useAlerts(api: AlertsApi, device: DeviceAdapter, signedIn: boolean): Alerts {
  const [state, setState] = useState<AlertsState>(DEFAULT_STATE);
  const [loaded, setLoaded] = useState(false);
  const [support, setSupport] = useState<DeviceSupport | null>(null);
  const [registered, setRegistered] = useState(() => device.registered());
  const [failed, setFailed] = useState(false);
  const live = useRef(true);
  /** What the account holds as far as this app knows: shown again when a save fails. */
  const saved = useRef<AlertsState>(DEFAULT_STATE);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  useEffect(() => {
    if (!signedIn) return;
    let current = true;
    api.state().then(
      (s) => {
        if (current) {
          saved.current = s;
          setState(s);
          setLoaded(true);
        }
      },
      () => undefined,
    );
    device
      .support()
      .then((s) => current && setSupport(s))
      .catch(() => current && setSupport({ kind: 'unavailable', reason: 'no-push' }));
    device
      .refresh()
      .catch(() => undefined)
      .finally(() => current && setRegistered(device.registered()));
    return () => {
      current = false;
    };
  }, [api, device, signedIn]);

  // The controls show a change at once (a radio or switch must not lag behind the tap) and go
  // back to what was saved if the save fails.
  const run = useCallback(async (call: () => Promise<void>, next: Partial<AlertsState>) => {
    setState((s) => ({ ...s, ...next }));
    try {
      await call();
      saved.current = { ...saved.current, ...next };
      if (live.current) setFailed(false);
    } catch (error) {
      if (live.current) {
        setState(saved.current);
        setFailed(true);
      }
      throw error;
    }
  }, []);
  const save = useCallback(
    (choices: AlertChoices) => run(() => api.save(choices), choices),
    [api, run],
  );
  const answer = useCallback(
    (choices: AlertChoices) => run(() => api.answer(choices), { ...choices, answered: true }),
    [api, run],
  );
  const enableDevice = useCallback(async () => {
    let result: 'granted' | 'denied';
    try {
      result = await device.enable();
    } catch {
      result = 'denied';
    }
    if (live.current) {
      setRegistered(device.registered());
      setSupport(await device.support().catch(() => null));
    }
    return result;
  }, [device]);
  const disableDevice = useCallback(async () => {
    await device.disable();
    if (live.current) setRegistered(device.registered());
  }, [device]);
  const setBadge = useCallback((count: number) => device.setBadge(count), [device]);

  return useMemo(
    () => ({
      loaded,
      state,
      support,
      registered,
      badgeSupport: device.badgeSupport(),
      failed,
      save,
      answer,
      enableDevice,
      disableDevice,
      setBadge,
    }),
    [
      loaded,
      state,
      support,
      registered,
      device,
      failed,
      save,
      answer,
      enableDevice,
      disableDevice,
      setBadge,
    ],
  );
}
