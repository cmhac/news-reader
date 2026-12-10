import '@ionic/react/css/core.css';
import '@news-reader/ui/fonts.css';
import '@news-reader/ui/tokens.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './app.css';
import { applyDisplayMode, cachedTheme, deviceStorage } from './settings/displayMode';

// The remembered mode applies before the first paint; the account's copy follows after sign-in.
applyDisplayMode(document.documentElement, window.location.search, cachedTheme(deviceStorage()));
createRoot(document.getElementById('root') as HTMLElement).render(<App />);
