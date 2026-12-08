import { IonApp, IonRouterOutlet, setupIonicReact } from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import { Navigate, Route } from 'react-router-dom';
import { Article } from './pages/Article';
import { Feed } from './pages/Feed';
import { Settings } from './pages/Settings';
import { SignIn } from './pages/SignIn';

setupIonicReact();

export function App() {
  return (
    <IonApp>
      <IonReactRouter>
        <IonRouterOutlet>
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
