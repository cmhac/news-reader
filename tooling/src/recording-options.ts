import { scriptFor } from './recording-scripts.js';
import { KEY_ROUTES } from './routes.js';

/** Stepped: each step's result is shown and held. Real time: ordinary video, movement included. */
export type Pace = 'stepped' | 'real-time';

export const USAGE = `Name the changed flows, and only those:
  pnpm record:ui '/feed?rec=follow-topics'
Saved flows are in tooling/src/recording-scripts.ts; add one for a new feature. A plain address such as /settings is opened and scrolled.
Options:
  --real-time   only when the change directly modifies scrolling or animation (stepped otherwise)
  --all         every key screen, 150 clips; only when Chris asks for it`;

export type Options = { routes: string[]; pace: Pace } | { error: string };

export function parseArgs(args: readonly string[]): Options {
  const options = args.filter((a) => a.startsWith('-'));
  const unknown = options.find((o) => o !== '--real-time' && o !== '--all');
  if (unknown) return { error: `Unknown option ${unknown}.\n${USAGE}` };
  const named = [...new Set(args.filter((a) => !a.startsWith('-')))];
  const routes = options.includes('--all') ? [...KEY_ROUTES] : named;
  if (routes.length === 0) return { error: USAGE };
  for (const r of routes) {
    if (!r.startsWith('/'))
      return { error: `"${r}" is not an address: start it with /.\n${USAGE}` };
    // Without this a mistyped flow would quietly become a clip of the screen scrolling.
    if (/[?&]rec=/.test(r) && !scriptFor(r)) return { error: `No script for ${r}.\n${USAGE}` };
  }
  return { routes, pace: options.includes('--real-time') ? 'real-time' : 'stepped' };
}

/** Stepped clips keep a processor busy; real-time ones mostly wait, but stutter when crowded. */
export const clipsAtOnce = (pace: Pace, processors: number): number =>
  pace === 'stepped' ? Math.min(8, processors) : Math.min(6, Math.floor(processors * 1.5));
