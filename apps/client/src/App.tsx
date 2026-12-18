import { IonApp, setupIonicReact } from '@ionic/react';
import { lazy, Suspense, useMemo } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { chooseBackend, type Backend } from './data/backend';
import { FeedScreen } from './pages/Feed';
import { Admin } from './pages/Admin';
import { Landing } from './pages/Landing';
import { Privacy } from './pages/Privacy';
import { SavedScreen } from './pages/Saved';
import { SharedLetter } from './pages/SharedLetter';
import { OldSendersAddress, Senders } from './pages/Senders';
import { Settings } from './pages/Settings';
import { Setup } from './pages/Setup';
import { SignIn } from './pages/SignIn';
import { Sources } from './pages/Sources';
import { AppProvider } from './shell/AppContext';
import { AppShell } from './shell/AppShell';
import { OnboardingGate } from './shell/OnboardingGate';
import { RequireAdmin } from './shell/RequireAdmin';
import { RequireReader } from './shell/RequireReader';

setupIonicReact();

/** Design system snapshot pages (/__ui/<component>?mode=light|dark|eink), loaded only when visited. */
const Snapshots = lazy(() => import('@news-reader/ui/snapshots'));
const SNAPSHOT_PREFIX = '/__ui/';

const reader = (screen: React.ReactNode) => (
  <RequireReader>
    <OnboardingGate>
      <AppShell>{screen}</AppShell>
    </OnboardingGate>
  </RequireReader>
);

export function App({ backend }: { backend?: Backend }) {
  const chosen = useMemo(() => backend ?? chooseBackend(), [backend]);
  if (window.location.pathname.startsWith(SNAPSHOT_PREFIX)) {
    return (
      <Suspense fallback={null}>
        <Snapshots />
      </Suspense>
    );
  }
  return (
    <IonApp>
      <AppProvider backend={chosen}>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/sign-in" element={<SignIn />} />
            {/* Spec 057: a shared newsletter opens for anyone, signed in or not. */}
            <Route path="/shared/:token" element={<SharedLetter />} />
            <Route path="/feed/*" element={reader(<FeedScreen />)} />
            <Route path="/sources/*" element={reader(<Sources />)} />
            <Route path="/saved/*" element={reader(<SavedScreen />)} />
            <Route path="/settings" element={reader(<Settings />)} />
            <Route
              path="/admin/*"
              element={reader(
                <RequireAdmin>
                  <Admin />
                </RequireAdmin>,
              )}
            />
            <Route
              path="/setup"
              element={
                <RequireReader>
                  <Setup />
                </RequireReader>
              }
            />
            <Route path="/sources/senders" element={reader(<Senders />)} />
            <Route path="/settings/senders" element={<OldSendersAddress />} />
            <Route path="*" element={<Navigate to="/feed" replace />} />
          </Routes>
        </BrowserRouter>
      </AppProvider>
    </IonApp>
  );
}
