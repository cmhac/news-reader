import { spawn, spawnSync } from 'node:child_process';
import {
  closeSync,
  existsSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readdirSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { formatFailure } from './message.js';
import { routeVariants, WIDTHS } from './routes.js';

export interface Issue {
  type: string;
  severity: string;
  element: string;
  detail: string;
}
export interface BaselineEntry {
  route: string;
  width: number;
  rule: string;
  selector: string;
}
export interface Finding extends Issue {
  route: string;
  width: number;
}
export interface Target {
  route: string;
  width: number;
  height: number;
}
export type Runner = (t: Target) => Promise<string>;
/** Reads the computed object-fit of every element matching each selector on a target. */
export type FitProbe = (t: Target, selectors: string[]) => Promise<Record<string, string[]>>;

/** object-fit values that crop or letterbox the picture instead of stretching it. */
const KEEPS_RATIO = new Set(['cover', 'contain', 'scale-down']);

/**
 * snug-cli 0.3.0 compares an image's natural and rendered ratios without reading object-fit,
 * so a picture cropped with object-fit: cover is reported as distorted. Such an error is a
 * false positive only when every element the selector matches keeps its ratio.
 */
export function keepsRatio(issue: Issue, fits: Record<string, string[]>): boolean {
  const found = fits[issue.element];
  return (
    issue.type === 'aspect-ratio' &&
    !!found &&
    found.length > 0 &&
    found.every((f) => KEEPS_RATIO.has(f))
  );
}

export const SNUG_VERSION = '0.3.0';
const here = dirname(fileURLToPath(import.meta.url));
export const BASELINE_FILE = resolve(here, '..', 'snug', 'baseline.yaml');
export const BASE_URL = 'http://localhost:5173';

export function parseSnug(text: string): Issue[] {
  const doc = parse(text) as { viewport?: unknown; issues?: Issue[] } | string | null;
  if (!doc || typeof doc !== 'object' || !('viewport' in doc)) {
    throw new Error('Output is not a Snug report (no "viewport" key)');
  }
  return (doc.issues ?? []).map((i) => ({
    type: i.type,
    severity: i.severity,
    element: i.element,
    detail: i.detail,
  }));
}

export function parseBaseline(text: string): BaselineEntry[] {
  return ((parse(text) as { errors?: BaselineEntry[] } | null)?.errors ?? []) as BaselineEntry[];
}

export function evaluateRun(
  issues: Issue[],
  key: { route: string; width: number },
  baseline: BaselineEntry[],
) {
  const known = (i: Issue) =>
    baseline.some(
      (b) =>
        b.route === key.route &&
        b.width === key.width &&
        b.rule === i.type &&
        b.selector === i.element,
    );
  return {
    errors: issues.filter((i) => i.severity === 'error' && !known(i)),
    warnings: issues.filter((i) => i.severity !== 'error'),
  };
}

export async function runAll(
  targets: Target[],
  baseline: BaselineEntry[],
  run: Runner,
  probe: FitProbe,
) {
  const errors: Finding[] = [];
  const warnings: Finding[] = [];
  for (const t of targets) {
    const r = evaluateRun(parseSnug(await run(t)), t, baseline);
    const ratio = [
      ...new Set(r.errors.filter((i) => i.type === 'aspect-ratio').map((i) => i.element)),
    ];
    const fits = ratio.length ? await probe(t, ratio) : {};
    for (const i of r.errors) {
      if (keepsRatio(i, fits)) {
        // Shown, never hidden: the picture is cropped on purpose, not stretched.
        warnings.push({
          ...i,
          severity: 'warning',
          detail: `${i.detail} (not distorted: object-fit ${fits[i.element]![0]} crops it)`,
          route: t.route,
          width: t.width,
        });
      } else errors.push({ ...i, route: t.route, width: t.width });
    }
    warnings.push(...r.warnings.map((i) => ({ ...i, route: t.route, width: t.width })));
  }
  return { errors, warnings };
}

export const allTargets = (): Target[] =>
  routeVariants().flatMap((route) =>
    WIDTHS.map((w) => ({ route, width: w.width, height: w.height })),
  );

/* v8 ignore start */
export function chromePath(): string | undefined {
  if (process.env.PUPPETEER_EXECUTABLE_PATH) return process.env.PUPPETEER_EXECUTABLE_PATH;
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH ?? '/opt/pw-browsers';
  if (!existsSync(base)) return undefined;
  const dir = readdirSync(base).find((d) => /^chromium-\d+$/.test(d));
  const exe = dir && join(base, dir, 'chrome-linux64', 'chrome');
  return exe && existsSync(exe) ? exe : undefined;
}

export const liveRunner: Runner = async (t) => {
  const env = {
    ...process.env,
    ...(chromePath() ? { PUPPETEER_EXECUTABLE_PATH: chromePath() } : {}),
  };
  // Snug's report goes to a file, not a pipe: Node exits before a large report written to a
  // pipe is flushed, which cut reports off mid-line (a feed with many images is ~180 KB).
  const dir = mkdtempSync(join(tmpdir(), 'snug-'));
  const file = join(dir, 'report.yaml');
  const out = openSync(file, 'w');
  try {
    const r = spawnSync(
      'pnpm',
      [
        'exec',
        'snug',
        'check',
        '--url',
        `${BASE_URL}${t.route}`,
        '--width',
        String(t.width),
        '--height',
        String(t.height),
        '--keep-alive',
        '0',
      ],
      { cwd: resolve(here, '..'), env, encoding: 'utf8', stdio: ['ignore', out, 'pipe'] },
    );
    const stdout = readFileSync(file, 'utf8');
    // Snug exits 1 whenever it reports issues, so the exit code says nothing; judge by the output.
    if (/Could not find Chrome/.test(r.stderr) || !stdout.includes('viewport')) {
      throw new Error(
        `Snug could not run (${r.stderr.split('\n')[0] || 'no report on stdout'}). Install a browser: pnpm exec playwright install chromium`,
      );
    }
    return stdout;
  } finally {
    closeSync(out);
    rmSync(dir, { recursive: true, force: true });
  }
};

export const liveProbe: FitProbe = async (t, selectors) => {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch(chromePath() ? { executablePath: chromePath() } : {});
  try {
    const page = await browser.newPage({ viewport: { width: t.width, height: t.height } });
    await page.goto(`${BASE_URL}${t.route}`, { waitUntil: 'networkidle' });
    // On a slow machine the network is idle before the page has drawn. An element that never
    // appears is still reported as an error.
    for (const sel of selectors)
      await page.waitForSelector(sel, { state: 'attached', timeout: 10_000 }).catch(() => null);
    return await page.evaluate(
      (list) =>
        Object.fromEntries(
          list.map((sel) => [
            sel,
            [...document.querySelectorAll(sel)].map((el) => getComputedStyle(el).objectFit),
          ]),
        ),
      selectors,
    );
  } finally {
    await browser.close();
  }
};

async function serverUp(): Promise<boolean> {
  try {
    return (await fetch(BASE_URL)).ok;
  } catch {
    return false;
  }
}

export async function main(_args: string[]): Promise<number> {
  let child: ReturnType<typeof spawn> | undefined;
  if (!(await serverUp())) {
    child = spawn('pnpm', ['dev:web'], {
      cwd: resolve(here, '..', '..'),
      stdio: 'ignore',
      detached: true,
    });
    for (let i = 0; i < 60 && !(await serverUp()); i++)
      await new Promise((r) => setTimeout(r, 500));
  }
  try {
    const baseline = parseBaseline(readFileSync(BASELINE_FILE, 'utf8'));
    const { errors, warnings } = await runAll(allTargets(), baseline, liveRunner, liveProbe);
    for (const w of warnings)
      console.warn(`snug warning ${w.route} @${w.width}: ${w.type} ${w.element}: ${w.detail}`);
    if (!errors.length) return 0;
    console.error(
      formatFailure({
        check: `Snug layout errors:\n  ${errors.map((e) => `${e.route} @${e.width}px: ${e.type} on ${e.element}: ${e.detail}`).join('\n  ')}`,
        reproduce: 'pnpm gate snug',
        fix: [
          'Open the route at the listed width and fix the layout (spacing, wrapping, sizing).',
          'Add a Playwright regression test in apps/client/tests/ui/ for the bug.',
          'Run the visual-qa review again after the fix.',
        ],
        doNot: ['add the error to tooling/snug/baseline.yaml'],
      }),
    );
    return 1;
  } finally {
    if (child?.pid) process.kill(-child.pid);
  }
}
/* v8 ignore stop */
