import '@ionic/react/css/core.css';
import '@news-reader/ui/fonts.css';
import '@news-reader/ui/tokens.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './app.css';
import { startKeyboardSpace } from './native/keyboardSpace';
import { registerServiceWorker } from './pwa/register';
import { applyDisplayMode, cachedTheme, deviceStorage } from './settings/displayMode';
import { startTextSize } from './settings/useTextSize';

// The remembered mode applies before the first paint; the account's copy follows after sign-in.
applyDisplayMode(document.documentElement, window.location.search, cachedTheme(deviceStorage()));
// Spec 097: the text size saved on this device applies before anything is drawn.
startTextSize();
// Spec 132: the app stays above the on-screen keyboard.
startKeyboardSpace();
createRoot(document.getElementById('root') as HTMLElement).render(<App />);
// Spec 053: the installable web app's local copy, in browsers only.
void registerServiceWorker();
