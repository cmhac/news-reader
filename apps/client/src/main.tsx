import '@ionic/react/css/core.css';
import './theme.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { applyMode } from './mode';

applyMode(document.documentElement, window.location.search);
createRoot(document.getElementById('root') as HTMLElement).render(<App />);
