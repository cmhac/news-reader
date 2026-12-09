import { IonApp, IonRouterOutlet, setupIonicReact } from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import { lazy, Suspense } from 'react';
import { Navigate, Route } from 'react-router-dom';
import { Article } from './pages/Article';
import { Feed } from './pages/Feed';
import { Home } from './pages/Home';
import { Privacy } from './pages/Privacy';
import { Settings } from './pages/Settings';
import { SignIn } from './pages/SignIn';

setupIonicReact();

/** Design system snapshot pages (/__ui/<component>?mode=light|dark|eink), loaded only when visited. */
const Snapshots = lazy(() => import('@news-reader/ui/snapshots'));
const SNAPSHOT_PREFIX = '/__ui/';

export function App() {
  if (window.location.pathname.startsWith(SNAPSHOT_PREFIX)) {
    return (
      <Suspense fallback={null}>
        <Snapshots />
      </Suspense>
    );
  }
  return (
    <IonApp>
      <IonReactRouter>
        <IonRouterOutlet>
          <Route path="/" element={<Home />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/feed" element={<Feed />} />
          <Route path="/article/:id" element={<Article />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/sign-in" element={<SignIn />} />
          <Route path="*" element={<Navigate to="/feed" replace />} />
        </IonRouterOutlet>
      </IonReactRouter>
    </IonApp>
  );
}
