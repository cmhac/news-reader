import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { serviceWorker } from './src/pwa/swPlugin';

export const DEV_PORT = 5173;

export default defineConfig({
  plugins: [react(), serviceWorker()],
  server: { port: DEV_PORT, strictPort: true },
  preview: { port: DEV_PORT, strictPort: true },
});
