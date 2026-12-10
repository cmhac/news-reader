import '@ionic/react/css/core.css';
import '@news-reader/ui/fonts.css';
import '@news-reader/ui/tokens.css';
import { applyMode, readMode } from '@news-reader/ui';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './app.css';

applyMode(document.documentElement, readMode(window.location.search));
createRoot(document.getElementById('root') as HTMLElement).render(<App />);
