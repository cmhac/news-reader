import { execFile, execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { availableParallelism, homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import type { Browser, Page } from '@playwright/test';
import { WIDTHS } from './routes.js';
import {
  browsersFolder,
  encodeArgs,
  ffmpegBuild,
  frameList,
  linkSystemFfmpeg,
  steppedPage,
  type SteppedSource,
} from './recording-capture.js';
import type { Manifest } from './recording-check.js';
import { clipsAtOnce, parseArgs, type Pace } from './recording-options.js';
import { screenFiles, screensHash } from './recording-screens.js';
import { RECORDING_STEPS } from './recording-steps.js';
import { runScript, scriptFor } from './recording-scripts.js';
import { loadScopes, SCOPES_FILE } from './scopes.js';

const MIB = 1024 * 1024;
/** One artifact publish accepts 64 MiB and 32 MiB a file (phase 0 experiments); stay under with a margin. */
export const BUNDLE_BUDGET_BYTES = 48 * MIB;
export const CLIP_BUDGET_BYTES = 24 * MIB;

export interface EncodeStep {
  crf: number;
  fps?: number;
}
/** Tried in order on the largest clip until the bundle fits. The first encode is CRF 28. */
export const ENCODE_STEPS: readonly EncodeStep[] = [
  { crf: 36 },
  { crf: 40 },
  { crf: 44 },
  { crf: 44, fps: 15 },
];

/** Every screen is recorded in all three modes, so a reviewer sees dark (true black) as well. */
export const RECORD_MODES = ['light', 'dark', 'eink'] as const;
export type RecordMode = (typeof RECORD_MODES)[number];

export interface ClipPlan {
  route: string;
  width: number;
  height: number;
  mode: RecordMode;
}

/** A flow named `rec=sideways…` is filmed on a phone held sideways (Galaxy S24 Ultra, spec 148). */
export const SIDEWAYS = { width: 832, height: 384 } as const;

const sizesFor = (route: string) => (/[?&]rec=sideways/.test(route) ? [SIDEWAYS] : WIDTHS);

export function planClips(routes: readonly string[]): ClipPlan[] {
  return routes.flatMap((route) =>
    RECORD_MODES.flatMap((mode) =>
      sizesFor(route).map(({ width, height }) => ({ route, width, height, mode })),
    ),
  );
}

/**
 * The address a clip records: the mode is always explicit, so the device setting never decides.
 * E-reader is asked for as a device (`ereader=1`), because `mode=eink` stops applying, and with it the
 * page bar, as soon as a clip opens another address.
 */
export const clipUrl = (c: ClipPlan): string =>
  `http://localhost:5173${c.route}${c.route.includes('?') ? '&' : '?'}${c.mode === 'eink' ? 'ereader=1' : `mode=${c.mode}`}`;

/**
 * What the device remembers before a clip starts. The app only switches to E-reader once the feed
 * opens, so without this a clip that starts elsewhere (setup) would show the light mode instead.
 */
export const clipStorage = (c: Pick<ClipPlan, 'mode'>) => ({
  cookies: [],
  origins:
    c.mode === 'eink'
      ? [{ origin: 'http://localhost:5173', localStorage: [{ name: 'nr.ereader', value: 'on' }] }]
      : [],
});

export const clipName = (c: ClipPlan): string =>
  `${c.route.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'home'}-${c.width}-${c.mode}`;

export interface BudgetResult {
  ok: boolean;
  sizes: Record<string, number>;
  actions: string[];
  /** Clips that could not be made small enough (the largest ones when only the total is too big). */
  tooBig: string[];
}

const sum = (sizes: Record<string, number>): number =>
  Object.values(sizes).reduce((a, b) => a + b, 0);

/**
 * Keeps the bundle inside the artifact limits by re-encoding the largest clips harder, one step at
 * a time. Never splits a clip. `encode` re-encodes one clip and returns its new size in bytes.
 */
export function fitBudget(
  start: Record<string, number>,
  encode: (file: string, step: EncodeStep) => number,
): BudgetResult {
  const sizes = { ...start };
  const next: Record<string, number> = {};
  const actions: string[] = [];
  for (;;) {
    const totalOver = sum(sizes) > BUNDLE_BUDGET_BYTES;
    const names = Object.keys(sizes).sort((a, b) => sizes[b]! - sizes[a]!);
    const over = names.filter((n) => totalOver || sizes[n]! > CLIP_BUDGET_BYTES);
    if (over.length === 0) return { ok: true, sizes, actions, tooBig: [] };
    const target = (totalOver ? names : over).find(
      (n) => (next[n] ?? 0) < ENCODE_STEPS.length && (totalOver || over.includes(n)),
    );
    if (!target) {
      const tooBig = totalOver ? names.slice(0, 3) : over;
      return { ok: false, sizes, actions, tooBig };
    }
    const step = ENCODE_STEPS[next[target] ?? 0]!;
    next[target] = (next[target] ?? 0) + 1;
    const before = sizes[target]!;
    sizes[target] = encode(target, step);
    actions.push(
      `${target}: re-encoded at CRF ${step.crf}${step.fps ? ` and ${step.fps} fps` : ''}, ${(before / MIB).toFixed(1)} to ${(sizes[target]! / MIB).toFixed(1)} MiB`,
    );
  }
}

/** One clip's outcome: the file it was saved in, or why it stopped. */
export type ClipResult = { plan: ClipPlan } & ({ file: string } | { reason: string });

export function buildManifest(
  about: { commit: string; pace: Pace; screens: string },
  results: readonly ClipResult[],
): Manifest {
  const failed = results.flatMap((r) =>
    'reason' in r ? [{ clip: clipName(r.plan), reason: r.reason }] : [],
  );
  return {
    ...about,
    clips: results.flatMap((r) =>
      'file' in r
        ? [{ file: r.file, route: r.plan.route, width: r.plan.width, mode: r.plan.mode }]
        : [],
    ),
    ...(failed.length ? { failed } : {}),
  };
}

/** Runs `work` on every item, `limit` at a time, and keeps the results in the items' order. */
export async function inParallel<T, R>(
  items: readonly T[],
  limit: number,
  work: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  let next = 0;
  const lane = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await work(items[i] as T);
    }
  };
  await Promise.all(Array.from({ length: limit }, lane));
  return results;
}

/** Paths from `git status --porcelain -z`: "XY path", where a rename is followed by its old path. */
export const uncommitted = (status: string): string[] =>
  status
    .split('\0')
    .filter(Boolean)
    .map((line) => line.replace(/^[ MTADRCU?!]{2} /, ''));

const esc = (t: string): string =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The page the artifact serves: every clip, labelled, with the commit it shows. No scripts, no network. */
export function renderIndexHtml(m: Manifest, date: string): string {
  const routes = [...new Set(m.clips.map((c) => c.route))];
  const sections = routes
    .map((route) => {
      const clips = m.clips
        .filter((c) => c.route === route)
        .map(
          (c) =>
            `<figure><video controls muted loop playsinline preload="metadata" src="${esc(c.file)}"></video><figcaption>${esc(c.mode)}, ${c.width}px wide</figcaption></figure>`,
        )
        .join('\n');
      return `<section><h2>${esc(route)}</h2><div class="clips">\n${clips}\n</div></section>`;
    })
    .join('\n');
  const pace =
    m.pace === 'stepped'
      ? 'Stepped: the result of each step is shown and held. Movement between steps is left out.'
      : 'Real time: movement is shown as it happens.';
  const failed = m.failed?.length
    ? `<h2>Not recorded</h2>\n<ul>${m.failed.map((f) => `<li>${esc(f.clip)}: ${esc(f.reason)}</li>`).join('')}</ul>\n`
    : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>UI recording ${esc(m.commit.slice(0, 8))}</title>
<style>body{font:16px system-ui,sans-serif;margin:1.5rem;max-width:80rem}.clips{display:flex;flex-wrap:wrap;gap:1rem}figure{margin:0}video{max-width:100%;max-height:70vh;border:1px solid #888}figcaption{font-size:.9rem}</style>
</head><body>
<h1>UI recording</h1>
<p>Commit <code>${esc(m.commit)}</code>, recorded ${esc(date)}.</p>
<p>${pace}</p>
${failed}${sections}
</body></html>
`;
}

/* v8 ignore start */
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const ORIGIN = 'http://localhost:5173';

/** Starts the app unless it is already running. Returns how to stop what was started. */
async function startApp(): Promise<() => void> {
  const up = () =>
    fetch(ORIGIN).then(
      (r) => r.ok,
      () => false,
    );
  if (await up()) return () => {};
  const server = spawn('pnpm', ['dev:web'], { stdio: 'ignore', detached: true });
  const stop = () => {
    try {
      if (server.pid) process.kill(-server.pid);
    } catch {
      // It already ended.
    }
  };
  for (let i = 0; i < 120; i++) {
    if (await up()) return stop;
    await sleep(500);
  }
  stop();
  throw new Error('the app did not start within a minute: run pnpm dev:web to see why');
}

/** Plays the flow's script, or walks down the whole page (spec 026 visual QA). */
async function play(page: SteppedSource, plan: ClipPlan): Promise<void> {
  await page.waitForTimeout(1500);
  const script = scriptFor(plan.route);
  if (script) return runScript(page, script);
  const scrolled = () =>
    page.evaluate(
      `Math.max(window.scrollY, ...[...document.querySelectorAll('*')].map((el) => el.scrollTop))`,
    );
  for (let step = 0, last = -1; step < 30; step++) {
    const now = await scrolled();
    if (now === last) break;
    last = now;
    await page.mouse.wheel(0, Math.round(plan.height * 0.6));
    await page.waitForTimeout(1200);
  }
}

/** Films one clip and returns what to encode: a browser video, or a list of pictures. */
async function film(browser: Browser, plan: ClipPlan, pace: Pace, raw: string): Promise<string> {
  const name = clipName(plan);
  const size = { width: plan.width, height: plan.height };
  const ctx = await browser.newContext({
    viewport: size,
    colorScheme: plan.mode === 'dark' ? 'dark' : 'light',
    storageState: clipStorage(plan),
    ...(pace === 'real-time' ? { recordVideo: { dir: raw, size } } : {}),
  });
  try {
    const page: Page = await ctx.newPage();
    const waiting = new Set<unknown>();
    page.on('request', (r) => waiting.add(r));
    page.on('requestfinished', (r) => waiting.delete(r));
    page.on('requestfailed', (r) => waiting.delete(r));
    // Before the page opens, so every timer in the app uses the clock a stepped clip moves.
    if (pace === 'stepped') await page.clock.install();
    await page.goto(clipUrl(plan));
    await page.mouse.move(plan.width / 2, plan.height / 2);
    const source = page as unknown as SteppedSource;
    if (pace === 'real-time') {
      await play(source, plan);
      await ctx.close();
      return (await page.video()?.path()) as string;
    }
    const stepped = steppedPage(source, {
      framePath: (n) => join(raw, `${name}-${n}.jpg`),
      pending: () => waiting.size,
      sleep,
    });
    await play(stepped.page, plan);
    const list = join(raw, `${name}.txt`);
    writeFileSync(list, frameList(stepped.frames));
    return list;
  } finally {
    await ctx.close();
  }
}

export async function main(args: string[]): Promise<number> {
  const options = parseArgs(args);
  if ('error' in options) {
    console.error(options.error);
    return 2;
  }
  const { routes, pace } = options;
  const ffmpeg = spawnSync('sh', ['-c', 'command -v ffmpeg'], { encoding: 'utf8' }).stdout.trim();
  if (!ffmpeg) {
    console.error(
      'ffmpeg is required for pnpm record:ui. Install it (apt-get install ffmpeg or brew install ffmpeg).',
    );
    return 2;
  }
  const cfg = loadScopes(SCOPES_FILE);
  const git = (...a: string[]) => execFileSync('git', a, { encoding: 'utf8' });
  const open = screenFiles(uncommitted(git('status', '--porcelain', '-uall', '-z')), cfg);
  if (open.length) {
    console.error(
      `Commit your screen changes first, because the recording names the commit it shows: ${open.join(', ')}`,
    );
    return 1;
  }
  const commit = git('rev-parse', 'HEAD').trim();
  const started = Date.now();
  const out = resolve('.recordings');
  const raw = join(out, 'raw');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(raw, { recursive: true });

  const browsers = browsersFolder(process.env, process.platform, homedir());
  const linked =
    pace === 'real-time'
      ? linkSystemFfmpeg(browsers, ffmpegBuild(process.platform), ffmpeg)
      : undefined;
  // Playwright reads this when it is first imported, which is below.
  if (linked) process.env.PLAYWRIGHT_BROWSERS_PATH = linked;
  // Cloud threads keep a browser here that may not be the build Playwright looks for.
  const cloud = '/opt/pw-browsers/chromium';
  const executablePath = process.env.PW_CHROMIUM_PATH || (existsSync(cloud) ? cloud : undefined);

  const sources: Record<string, string> = {};
  let results: ClipResult[];
  let stopApp = () => {};
  let browser: Browser | undefined;
  try {
    stopApp = await startApp();
    const { chromium } = await import('@playwright/test');
    browser = await chromium.launch({ executablePath });
    const running = browser;
    const run = promisify(execFile);
    results = await inParallel(
      planClips(routes),
      clipsAtOnce(pace, availableParallelism()),
      async (plan) => {
        const file = `${clipName(plan)}.mp4`;
        try {
          const source = await film(running, plan, pace, raw);
          await run('ffmpeg', encodeArgs(source, join(out, file), { crf: 28 }));
          sources[file] = source;
          return { plan, file };
        } catch (e) {
          rmSync(join(out, file), { force: true });
          return { plan, reason: (e as Error).message.split('\n')[0] as string };
        }
      },
    );
  } finally {
    await browser?.close();
    stopApp();
    if (linked) rmSync(linked, { recursive: true, force: true });
  }

  const sizes = Object.fromEntries(
    Object.keys(sources).map((f) => [f, statSync(join(out, f)).size]),
  );
  const fit = fitBudget(sizes, (file, step) => {
    execFileSync('ffmpeg', encodeArgs(sources[file] as string, join(out, file), step), {
      stdio: 'ignore',
    });
    return statSync(join(out, file)).size;
  });
  rmSync(raw, { recursive: true, force: true });
  for (const a of fit.actions) console.log(a);
  if (!fit.ok) {
    console.error(
      `The recording does not fit one artifact (48 MiB total, 24 MiB a clip). Too big: ${fit.tooBig.join(', ')}. Record fewer flows at once.`,
    );
    return 1;
  }
  const manifest = buildManifest({ commit, pace, screens: screensHash(cfg) }, results);
  writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  writeFileSync(
    join(out, 'index.html'),
    renderIndexHtml(manifest, new Date().toISOString().slice(0, 10)),
  );
  console.log(
    `Recorded ${manifest.clips.length} of ${results.length} ${pace} clips for ${commit.slice(0, 8)} in .recordings/ in ${Math.round((Date.now() - started) / 1000)} s.`,
  );
  if (manifest.failed) {
    console.error(
      `${manifest.failed.length} failed. Fix the flow in tooling/src/recording-scripts.ts (no commit needed) or the screen, then record again before publishing:\n` +
        manifest.failed.map((f) => `  ${f.clip}: ${f.reason}`).join('\n'),
    );
    return 1;
  }
  console.log(
    'Next:\n' +
      RECORDING_STEPS.slice(1)
        .map((t, i) => `  ${i + 1}. ${t}`)
        .join('\n'),
  );
  return 0;
}
if (process.argv[1]?.endsWith('record-ui.ts')) process.exit(await main(process.argv.slice(2)));
/* v8 ignore stop */
