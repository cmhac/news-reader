import type { SupabaseClient } from '@supabase/supabase-js';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { chooseDevice } from '../alerts/device';
import { openPath } from '../alerts/openPath';
import type { FakeOptions } from '../alerts/device/fake';
import { AlertsProvider, useAlerts } from '../alerts/useAlerts';
import { desktopAlertsEnv, useDesktopAlerts } from '../alerts/useDesktopAlerts';
import { useConnection, type ConnectionState } from '../auth/useConnection';
import type { AlertsDemo, Backend, DemoVariant, Services } from '../data/backend';
import { shellKind } from '../native/appLink';
import type { FirstPassProgress } from '../gmail/firstPass/runFirstPass';
import { useDisplayMode, type DisplayState } from '../settings/useDisplayMode';

export type ReadyState = Services & {
  kind: 'ready';
  reader: ConnectionState;
  demo: boolean;
  /** The signed-in reader may change the shared catalogue (the server checks again). */
  admin: boolean;
  /** The signed-in administrator is the owner, who alone changes roles (spec 078). */
  owner: boolean;
  display: DisplayState;
};

export type AppState = ReadyState | { kind: 'error'; message: string };

const AppContext = createContext<AppState>({ kind: 'error', message: 'No backend' });

export const useApp = (): AppState => useContext(AppContext);

/** Sets the app state directly; used by tests and by AppProvider. */
export const AppStateProvider = AppContext.Provider;

export { AFTER_SIGN_IN } from './afterSignIn';

const NOBODY = { admin: false, owner: false };

/** Asks the server once per signed-in reader (each app start) whether they are an administrator,
 * and whether they are the owner (spec 078). */
export function useAdmin(
  services: Services,
  signedInAs: string | null,
): { admin: boolean; owner: boolean } {
  const [role, setRole] = useState(NOBODY);
  useEffect(() => {
    setRole(NOBODY);
    if (!signedInAs) return;
    let live = true;
    services.adminApi.me().then(
      (me) => live && setRole({ admin: me.admin, owner: me.admin && me.owner }),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [services, signedInAs]);
  return role;
}

/** The sample app's device for each `&alerts=` state (spec 102). */
export function demoDevice(state: AlertsDemo = 'none'): FakeOptions {
  if (state === 'blocked') return { support: { kind: 'blocked' } };
  if (state === 'home-screen') return { support: { kind: 'home-screen-needed' } };
  return {};
}

/** Alerts for the signed-in reader on this device (spec 102); the desktop app shows its own. */
function useDeviceAlerts(
  services: Services,
  signedIn: boolean,
  admin: boolean,
  demo: boolean,
  alertsDemo?: AlertsDemo,
) {
  const kind = useMemo(() => shellKind(), []);
  const device = useMemo(
    () => chooseDevice(services.alerts, { kind, demo: demo ? demoDevice(alertsDemo) : null }),
    [services.alerts, kind, demo, alertsDemo],
  );
  const alerts = useAlerts(services.alerts, device, signedIn);
  const desktop = useMemo(
    () => (!demo && kind === 'desktop' ? desktopAlertsEnv(openPath) : null),
    [demo, kind],
  );
  useDesktopAlerts(
    services.alerts,
    signedIn && alerts.registered,
    desktop,
    admin ? services.adminApi.trendOutage : null,
  );
  return alerts;
}

function Ready({
  services,
  reader,
  demo,
  alertsDemo,
  children,
}: {
  services: Services;
  reader: ConnectionState;
  demo: boolean;
  alertsDemo?: AlertsDemo;
  children: ReactNode;
}) {
  const { admin, owner } = useAdmin(services, reader.signedInAs);
  const display = useDisplayMode(services.settings, Boolean(reader.signedInAs));
  const alerts = useDeviceAlerts(services, Boolean(reader.signedInAs), admin, demo, alertsDemo);
  const { registered, disableDevice, setBadge } = alerts;
  // Signing out stops this device's alerts and clears its badge first (spec 102 FR-017).
  const signedOutReader = useMemo<ConnectionState>(
    () => ({
      ...reader,
      signOut: () => {
        void Promise.all([setBadge(0), registered ? disableDevice() : undefined])
          .catch(() => undefined)
          .finally(() => reader.signOut());
      },
    }),
    [reader, registered, disableDevice, setBadge],
  );
  return (
    <AppContext.Provider
      value={{ kind: 'ready', ...services, reader: signedOutReader, demo, admin, owner, display }}
    >
      <AlertsProvider value={alerts}>{children}</AlertsProvider>
    </AppContext.Provider>
  );
}

function SupabaseApp({
  client,
  services,
  children,
}: {
  client: SupabaseClient;
  services: Services;
  children: ReactNode;
}) {
  const reader = useConnection(client);
  return (
    <Ready services={services} reader={reader} demo={false}>
      {children}
    </Ready>
  );
}

const DEMO_NOTE = 'This is the sample app, so nothing was sent';

const DEMO_CONNECTION = {
  email: 'reader@example.com',
  connectedAt: '2026-12-08T15:00:00Z',
  needsReconnectSince: null,
  syncEnabled: false,
};

/** How long each step of the sample first pass takes, and how many steps (spec 062). */
export const DEMO_PASS_TICK_MS = 1000;
export const DEMO_PASS_TICKS = 6;

/** The sample first pass at tick `n` of DEMO_PASS_TICKS: about 50 emails a second, newest first. */
export function demoPassAt(n: number, now: Date = new Date()): FirstPassProgress {
  return {
    status: n >= DEMO_PASS_TICKS ? 'done' : 'running',
    checked: n * 48,
    senders: Math.min(n * 3, 15),
    backTo: n === 0 ? null : new Date(now.getTime() - n * 3 * 86_400_000).toISOString(),
  };
}

/**
 * The sample reader for development builds with no backend: signed in, Gmail connected. In the
 * `onboarding` variant (spec 062) Gmail starts unconnected, and Connect Gmail connects it at once
 * and plays a few seconds of a sample first pass.
 */
export function useDemoReader(variant: DemoVariant = 'admin'): ConnectionState {
  const fresh = variant === 'onboarding';
  const [message, setMessage] = useState<string | null>(null);
  const [connection, setConnection] = useState<ConnectionState['connection']>(
    fresh ? null : { ...DEMO_CONNECTION, syncEnabled: variant === 'gmail' },
  );
  const [firstPass, setFirstPass] = useState<FirstPassProgress | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
    },
    [],
  );
  const note = () => setMessage(DEMO_NOTE);
  const connect = () => {
    if (!fresh || connection) {
      note();
      return;
    }
    setConnection(DEMO_CONNECTION);
    setMessage(`Gmail connected: ${DEMO_CONNECTION.email}`);
    let tick = 0;
    setFirstPass(demoPassAt(0));
    timer.current = setInterval(() => {
      tick += 1;
      setFirstPass(demoPassAt(tick));
      if (tick >= DEMO_PASS_TICKS && timer.current) clearInterval(timer.current);
    }, DEMO_PASS_TICK_MS);
  };
  return {
    loading: false,
    signedInAs: 'reader@example.com',
    connection,
    message,
    linkSent: false,
    firstPass,
    signInWithGoogle: async () => note(),
    connect,
    turnOnSync: note,
    syncOutcome: null,
    setMoveNewsletters: async (movesNewsletters) => {
      setConnection((now) => now && { ...now, movesNewsletters });
      return true;
    },
    disconnect: note,
    sendLink: async () => {
      note();
      return null;
    },
    verifyCode: async () => {
      note();
      return null;
    },
    signOut: note,
  };
}

function DemoApp({
  services,
  variant,
  alertsDemo,
  children,
}: {
  services: Services;
  variant?: DemoVariant;
  alertsDemo?: AlertsDemo;
  children: ReactNode;
}) {
  const reader = useDemoReader(variant);
  return (
    <Ready services={services} reader={reader} demo alertsDemo={alertsDemo}>
      {children}
    </Ready>
  );
}

const servicesOf = (backend: Services): Services => ({
  feed: backend.feed,
  catalogue: backend.catalogue,
  settings: backend.settings,
  senders: backend.senders,
  shares: backend.shares,
  adminApi: backend.adminApi,
  alerts: backend.alerts,
  collections: backend.collections,
  queue: backend.queue,
  topics: backend.topics,
});

export function AppProvider({ backend, children }: { backend: Backend; children: ReactNode }) {
  const errorState = useMemo<AppState>(
    () => ({ kind: 'error', message: backend.kind === 'error' ? backend.message : '' }),
    [backend],
  );
  const services = useMemo(
    () => (backend.kind === 'error' ? null : servicesOf(backend)),
    [backend],
  );
  if (backend.kind === 'supabase' && services) {
    return (
      <SupabaseApp client={backend.client} services={services}>
        {children}
      </SupabaseApp>
    );
  }
  if (services) {
    return (
      <DemoApp
        services={services}
        variant={'variant' in backend ? backend.variant : undefined}
        alertsDemo={'alertsDemo' in backend ? backend.alertsDemo : undefined}
      >
        {children}
      </DemoApp>
    );
  }
  return <AppContext.Provider value={errorState}>{children}</AppContext.Provider>;
}
