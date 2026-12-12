import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

export const SW_FILE = 'sw.js';
const ENTRY = resolve(__dirname, 'sw.ts');
/**
 * Files from public/ that the shell needs offline. Built scripts and styles are added from the
 * bundle; fonts and pictures are kept the first time they load (cache first), not up front.
 */
export const PUBLIC_SHELL = [
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/favicon-32.png',
];

interface ChunkLike {
  type: 'chunk' | 'asset';
  fileName: string;
  code?: string;
}

/** The files to keep, in a stable order, and a version that changes whenever any of them does. */
export function shellManifest(fileNames: string[]): { version: string; files: string[] } {
  const built = fileNames
    .filter((name) => name.startsWith('assets/') && /\.(js|css)$/.test(name))
    .map((name) => `/${name}`)
    .sort();
  const files = [...built, ...PUBLIC_SHELL];
  const version = createHash('sha256').update(files.join('\n')).digest('hex').slice(0, 12);
  return { version, files };
}

/**
 * Builds src/pwa/sw.ts into dist/sw.js (no hash, so its address never changes) and puts the
 * version and file list in front of it. Each deploy changes sw.js, so browsers pick up the new
 * worker, which drops the old copy (spec 053 research R6).
 */
export function serviceWorker(): Plugin {
  return {
    name: 'news-reader-service-worker',
    apply: 'build',
    buildStart() {
      this.emitFile({ type: 'chunk', id: ENTRY, fileName: SW_FILE });
    },
    generateBundle(_options, bundle) {
      const files = bundle as unknown as Record<string, ChunkLike>;
      const worker = files[SW_FILE];
      if (!worker || worker.type !== 'chunk') return;
      const manifest = shellManifest(Object.keys(files).filter((name) => name !== SW_FILE));
      worker.code = `self.__NR_SW_MANIFEST__=${JSON.stringify(manifest)};\n${worker.code ?? ''}`;
    },
  };
}
