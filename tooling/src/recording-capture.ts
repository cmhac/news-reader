import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  symlinkSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { ScriptPage } from './recording-scripts.js';

/** One picture of a stepped clip and how long it stays on screen. */
export interface Frame {
  file: string;
  seconds: number;
}

/** What a stepped clip needs from a Playwright page whose clock was installed before it opened. */
export interface SteppedSource extends ScriptPage {
  clock: { runFor(ms: number): Promise<void> };
  evaluate(code: string): Promise<number>;
  screenshot(options: { path: string; type: 'jpeg'; quality: number }): Promise<unknown>;
}

export interface SteppedOptions {
  framePath: (n: number) => string;
  /** How many requests the page is waiting for. */
  pending: () => number;
  sleep: (ms: number) => Promise<void>;
}

const POLL_MS = 40;
/** A request that never ends (a stream) must not hold a clip up. */
const REQUEST_POLLS = 50;
const SCROLL_POLLS = 40;
/** A longer wait (a timer measured in minutes) passes on the page's clock but is held only this long. */
const MAX_HOLD_MS = 5000;

// Text, not functions: they run in the page. An endless animation refuses to finish and is left alone.
const FINISH_ANIMATIONS = `document.getAnimations().filter((a) => {
  try { a.finish(); return true; } catch { return false; }
}).length`;
const SCROLL_POSITION = `[...document.querySelectorAll('*')].reduce((n, el) => n + el.scrollTop, window.scrollY)`;

/**
 * The same page, except that waiting costs no time: the page's clock jumps ahead, whatever was
 * moving is brought to its end, and the result becomes one picture held for the length of the wait
 * (5 seconds at most).
 */
export function steppedPage<P extends SteppedSource>(
  source: P,
  { framePath, pending, sleep }: SteppedOptions,
): { page: P; frames: Frame[] } {
  const frames: Frame[] = [];
  const settle = async () => {
    for (let i = 0; i < REQUEST_POLLS && pending() > 0; i++) await sleep(POLL_MS);
    for (let i = 0; i < 3; i++) {
      const finished = await source.evaluate(FINISH_ANIMATIONS);
      await sleep(POLL_MS);
      if (finished === 0) break;
    }
    let last = await source.evaluate(SCROLL_POSITION);
    for (let i = 0; i < SCROLL_POLLS; i++) {
      await sleep(POLL_MS);
      const now = await source.evaluate(SCROLL_POSITION);
      if (now === last) break;
      last = now;
    }
  };
  const waitForTimeout = async (ms: number) => {
    await source.clock.runFor(ms);
    await settle();
    const file = framePath(frames.length);
    await source.screenshot({ path: file, type: 'jpeg', quality: 90 });
    frames.push({ file, seconds: Math.min(ms, MAX_HOLD_MS) / 1000 });
  };
  const page = new Proxy(source, {
    get(target, key) {
      if (key === 'waitForTimeout') return waitForTimeout;
      const value: unknown = Reflect.get(target, key, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  return { page, frames };
}

/** The pictures as an ffmpeg concat list. The last one is named twice, or its length is ignored. */
export const frameList = (frames: readonly Frame[]): string =>
  [
    ...frames.map((f) => `file '${f.file}'\nduration ${f.seconds}`),
    ...frames.slice(-1).map((f) => `file '${f.file}'`),
  ].join('\n') + '\n';

/** ffmpeg arguments that turn a picture list (.txt) or a browser video into an MP4. */
export function encodeArgs(
  source: string,
  mp4: string,
  step: { crf: number; fps?: number },
): string[] {
  const pictures = source.endsWith('.txt');
  const fps = step.fps ?? (pictures ? 10 : undefined);
  return [
    '-y',
    '-threads',
    '2',
    ...(pictures ? ['-f', 'concat', '-safe', '0'] : []),
    '-i',
    source,
    ...(fps ? ['-vf', `fps=${fps}`] : []),
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    String(step.crf),
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    mp4,
  ];
}

/** Where the installed Playwright looks for its own ffmpeg, inside its browsers folder. */
export function ffmpegBuild(platform: NodeJS.Platform): string {
  let from = createRequire(import.meta.url);
  for (const name of ['@playwright/test', 'playwright', 'playwright-core'])
    from = createRequire(from.resolve(`${name}/package.json`));
  const file = join(dirname(from.resolve('./package.json')), 'browsers.json');
  const { browsers } = JSON.parse(readFileSync(file, 'utf8')) as {
    browsers: { name: string; revision: string }[];
  };
  const own = browsers.filter((b) => b.name === 'ffmpeg').map((b) => `ffmpeg-${b.revision}`);
  return `${own.join()}/${platform === 'darwin' ? 'ffmpeg-mac' : 'ffmpeg-linux'}`;
}

export const browsersFolder = (
  env: Record<string, string | undefined>,
  platform: NodeJS.Platform,
  home: string,
): string =>
  env.PLAYWRIGHT_BROWSERS_PATH ||
  join(home, platform === 'darwin' ? 'Library/Caches' : '.cache', 'ms-playwright');

/**
 * Cloud threads have browsers but not the ffmpeg build this Playwright films with. Makes a
 * temporary browsers folder that links to what is installed and to the system ffmpeg, and returns
 * it; returns nothing when the build is there. The caller deletes the folder.
 */
export function linkSystemFfmpeg(
  browsers: string,
  build: string,
  ffmpeg: string,
): string | undefined {
  if (existsSync(join(browsers, build))) return undefined;
  const folder = mkdtempSync(join(tmpdir(), 'nr-browsers-'));
  for (const name of existsSync(browsers) ? readdirSync(browsers) : [])
    if (name !== dirname(build)) symlinkSync(join(browsers, name), join(folder, name));
  mkdirSync(join(folder, dirname(build)));
  symlinkSync(ffmpeg, join(folder, build));
  return folder;
}
