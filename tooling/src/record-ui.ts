import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { KEY_ROUTES, MODES, WIDTHS } from './routes.js';
import type { Clip, Manifest } from './recording-check.js';

/** GitHub caps uploaded videos at 10 MB on free plans; keep a margin. Confirmed by the phase 0 experiments. */
export const UPLOAD_CAP_BYTES = 9.5 * 1024 * 1024;

export interface ClipPlan {
  route: string;
  width: number;
  height: number;
  mode: 'default' | 'eink';
}

export function planClips(routes: readonly string[] = KEY_ROUTES): ClipPlan[] {
  return routes.flatMap((route) =>
    MODES.flatMap((m) =>
      WIDTHS.map((w) => ({
        route,
        width: w.width,
        height: w.height,
        mode: (m ? 'eink' : 'default') as 'default' | 'eink',
      })),
    ),
  );
}

export const clipName = (c: ClipPlan): string =>
  `${c.route.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '-')}-${c.width}-${c.mode}`;

export const partsNeeded = (bytes: number): number =>
  Math.max(1, Math.ceil(bytes / UPLOAD_CAP_BYTES));

export const segmentSeconds = (durationSec: number, parts: number): number =>
  Math.ceil((durationSec / parts) * 1.05);

export function buildManifest(
  commit: string,
  recorded: { name: string; route: string; width: number; mode: string; files: string[] }[],
): Manifest {
  const clips: Clip[] = recorded.flatMap((r) =>
    r.files.map((file, i) => ({ file, route: r.route, width: r.width, mode: r.mode, part: i + 1 })),
  );
  return { commit, clips };
}

/* v8 ignore start */
const duration = (file: string): number =>
  Number(
    execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file],
      { encoding: 'utf8' },
    ).trim(),
  );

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
      recordVideo: { dir: join(out, 'raw'), size: { width: plan.width, height: plan.height } },
    });
    const page = await ctx.newPage();
    await page.goto(
      `http://localhost:5173${plan.route}${plan.mode === 'eink' ? '?mode=eink' : ''}`,
    );
    await page.waitForTimeout(1500);
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(800);
    const video = page.video();
    await ctx.close();
    const webm = join(out, 'raw', `${name}.webm`);
    renameSync((await video?.path()) as string, webm);
    const mp4 = join(out, `${name}.mp4`);
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-i',
        webm,
        '-c:v',
        'libx264',
        '-crf',
        '32',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        mp4,
      ],
      { stdio: 'ignore' },
    );
    let files = [`${name}.mp4`];
    const parts = partsNeeded(statSync(mp4).size);
    if (parts > 1) {
      execFileSync(
        'ffmpeg',
        [
          '-y',
          '-i',
          mp4,
          '-c',
          'copy',
          '-f',
          'segment',
          '-segment_time',
          String(segmentSeconds(duration(mp4), parts)),
          '-reset_timestamps',
          '1',
          join(out, `${name}-part%d.mp4`),
        ],
        { stdio: 'ignore' },
      );
      rmSync(mp4);
      files = readdirSync(out)
        .filter((f) => f.startsWith(`${name}-part`))
        .sort();
    }
    recorded.push({ name, route: plan.route, width: plan.width, mode: plan.mode, files });
  }
  await browser.close();
  if (server?.pid) process.kill(-server.pid);
  rmSync(join(out, 'raw'), { recursive: true, force: true });
  writeFileSync(
    join(out, 'manifest.json'),
    JSON.stringify(buildManifest(commit, recorded), null, 2) + '\n',
  );
  console.log(
    `Recorded ${recorded.length} clip(s) for ${commit.slice(0, 8)} in .recordings/. Post them: gh pr comment <PR> --attach .recordings/*.mp4`,
  );
  return 0;
}
if (process.argv[1]?.endsWith('record-ui.ts')) process.exit(await main(process.argv.slice(2)));
/* v8 ignore stop */
