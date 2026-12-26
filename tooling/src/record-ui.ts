import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { KEY_ROUTES, WIDTHS } from './routes.js';
import type { Manifest } from './recording-check.js';
import { RECORDING_STEPS } from './recording-steps.js';
import { runScript, scriptFor, type ScriptPage } from './recording-scripts.js';

const MIB = 1024 * 1024;
/** One artifact publish accepts 64 MiB and 32 MiB a file (phase 0 experiments); stay under with a margin. */
export const BUNDLE_BUDGET_BYTES = 48 * MIB;
export const CLIP_BUDGET_BYTES = 24 * MIB;

export interface EncodeStep {
  crf: number;
  fps?: number;
}
/** Tried in order on the largest clip until the bundle fits. The first encode is CRF 32. */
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

export function planClips(routes: readonly string[] = KEY_ROUTES): ClipPlan[] {
  return routes.flatMap((route) =>
    RECORD_MODES.flatMap((mode) =>
      WIDTHS.map((w) => ({ route, width: w.width, height: w.height, mode })),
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

export function buildManifest(
  commit: string,
  recorded: { name: string; route: string; width: number; mode: string; file: string }[],
): Manifest {
  return {
    commit,
    clips: recorded.map((r) => ({ file: r.file, route: r.route, width: r.width, mode: r.mode })),
  };
}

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
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>UI recording ${esc(m.commit.slice(0, 8))}</title>
<style>body{font:16px system-ui,sans-serif;margin:1.5rem;max-width:80rem}.clips{display:flex;flex-wrap:wrap;gap:1rem}figure{margin:0}video{max-width:100%;max-height:70vh;border:1px solid #888}figcaption{font-size:.9rem}</style>
</head><body>
<h1>UI recording</h1>
<p>Commit <code>${esc(m.commit)}</code>, recorded ${esc(date)}.</p>
${sections}
</body></html>
`;
}

/* v8 ignore start */
const encode = (webm: string, mp4: string, step: EncodeStep): number => {
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-i',
      webm,
      ...(step.fps ? ['-r', String(step.fps)] : []),
      '-c:v',
      'libx264',
      '-crf',
      String(step.crf),
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      mp4,
    ],
    { stdio: 'ignore' },
  );
  return statSync(mp4).size;
};

export async function main(args: string[]): Promise<number> {
  if (spawnSync('ffmpeg', ['-version']).status !== 0) {
    console.error(
      'ffmpeg is required for pnpm record:ui. Install it (apt-get install ffmpeg or brew install ffmpeg).',
    );
    return 2;
  }
  const status = execFileSync('git', ['status', '--porcelain', '--', 'apps', 'packages/ui'], {
    encoding: 'utf8',
  }).trim();
  if (status) {
    console.error(
      'Commit your frontend changes first: the recording must name the commit it shows.',
    );
    return 1;
  }
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const routes = args.length ? args : [...KEY_ROUTES];
  const out = resolve('.recordings');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'raw'), { recursive: true });
  const up = () =>
    fetch('http://localhost:5173').then(
      (r) => r.ok,
      () => false,
    );
  const server = (await up())
    ? undefined
    : spawn('pnpm', ['dev:web'], { stdio: 'ignore', detached: true });
  for (let i = 0; server && i < 60 && !(await up()); i++)
    await new Promise((r) => setTimeout(r, 500));
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM_PATH || undefined,
  });
  const recorded = [];
  for (const plan of planClips(routes)) {
    const name = clipName(plan);
    const ctx = await browser.newContext({
      viewport: { width: plan.width, height: plan.height },
      colorScheme: plan.mode === 'dark' ? 'dark' : 'light',
      storageState: clipStorage(plan),
      recordVideo: { dir: join(out, 'raw'), size: { width: plan.width, height: plan.height } },
    });
    const page = await ctx.newPage();
    await page.goto(clipUrl(plan));
    await page.waitForTimeout(1500);
    const script = scriptFor(plan.route);
    if (script) {
      await runScript(page as unknown as ScriptPage, script);
    } else {
      // Walk down the whole page, pausing on each screenful, so long pages (such as a
      // snapshot page with every state) are seen in full (spec 026 visual QA).
      await page.mouse.move(plan.width / 2, plan.height / 2);
      const scrolled = () =>
        page.evaluate(() =>
          Math.max(
            window.scrollY,
            ...[...document.querySelectorAll('*')].map((el) => el.scrollTop),
          ),
        );
      for (let step = 0, last = -1; step < 30; step++) {
        const now = await scrolled();
        if (now === last) break;
        last = now;
        await page.mouse.wheel(0, Math.round(plan.height * 0.6));
        await page.waitForTimeout(1200);
      }
    }
    const video = page.video();
    await ctx.close();
    const webm = join(out, 'raw', `${name}.webm`);
    renameSync((await video?.path()) as string, webm);
    const mp4 = join(out, `${name}.mp4`);
    encode(webm, mp4, { crf: 32 });
    recorded.push({
      name,
      route: plan.route,
      width: plan.width,
      mode: plan.mode,
      file: `${name}.mp4`,
    });
  }
  await browser.close();
  if (server?.pid) process.kill(-server.pid);
  const sizes = Object.fromEntries(recorded.map((r) => [r.file, statSync(join(out, r.file)).size]));
  const fit = fitBudget(sizes, (file, step) =>
    encode(join(out, 'raw', file.replace(/\.mp4$/, '.webm')), join(out, file), step),
  );
  rmSync(join(out, 'raw'), { recursive: true, force: true });
  for (const a of fit.actions) console.log(a);
  if (!fit.ok) {
    console.error(
      `The recording does not fit one artifact (48 MiB total, 24 MiB a clip). Too big: ${fit.tooBig.join(', ')}. Record fewer routes: pnpm record:ui /feed`,
    );
    return 1;
  }
  const manifest = buildManifest(commit, recorded);
  writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  writeFileSync(
    join(out, 'index.html'),
    renderIndexHtml(manifest, new Date().toISOString().slice(0, 10)),
  );
  console.log(
    `Recorded ${recorded.length} clip(s) for ${commit.slice(0, 8)} in .recordings/. Next:\n` +
      RECORDING_STEPS.slice(1)
        .map((t, i) => `  ${i + 1}. ${t}`)
        .join('\n'),
  );
  return 0;
}
if (process.argv[1]?.endsWith('record-ui.ts')) process.exit(await main(process.argv.slice(2)));
/* v8 ignore stop */
