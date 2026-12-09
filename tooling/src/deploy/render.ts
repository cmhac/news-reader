import { type Ctx, errText, mask, redact } from './runner.js';
import { applied, failed, type Result, skipped, upToDate } from './summary.js';
import type { Target } from './targets.js';

const API = 'https://api.render.com/v1';
const REPO = /cmhac\/news-reader/;

/** Fails when the blueprint file is invalid; needs no API key. */
export function validate(ctx: Ctx, t: Target): Result {
  const r = ctx.run('render', ['blueprints', 'validate', 'render.yaml']);
  if (r.code !== 0) {
    return failed(
      'Render blueprint validation',
      t.name,
      redact(`${r.stdout}\n${r.stderr}`, ctx.masked).trim().split('\n').slice(-6).join(' | '),
      'fix render.yaml (run `render blueprints validate` locally), then push again',
    );
  }
  return upToDate('Render blueprint validation', t.name, ['render.yaml is valid']);
}

type Json = Record<string, unknown>;
const rec = (v: unknown): Json => (v && typeof v === 'object' ? (v as Json) : {});
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

async function get(ctx: Ctx, key: string, path: string): Promise<unknown> {
  const r = await ctx.http(`${API}${path}`, {
    headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
  });
  if (r.status !== 200) throw new Error(`Render API ${path.split('?')[0]} answered ${r.status}`);
  return JSON.parse(r.text) as unknown;
}

/** After a merge: what Render's Auto Sync did, by names only. */
export async function report(ctx: Ctx, t: Target): Promise<Result> {
  const key = ctx.env.RENDER_API_KEY;
  if (!key) {
    return failed(
      'Render sync',
      t.name,
      'missing secrets: RENDER_API_KEY',
      'set RENDER_API_KEY in GitHub, Settings, Secrets and variables, Actions, then re-run',
    );
  }
  mask(ctx, key);
  try {
    const items = (await get(ctx, key, '/blueprints?limit=50')) as unknown[];
    const bp = items.map((i) => rec(rec(i).blueprint ?? i)).find((b) => REPO.test(str(b.repo)));
    if (!bp) {
      return failed(
        'Render sync',
        t.name,
        'no Render blueprint is linked to cmhac/news-reader',
        'in Render, create a Blueprint from this repository (branch main, path render.yaml, Auto Sync on); see docs/setup/manual-setup.md',
      );
    }
    const status = str(bp.status);
    const auto = bp.autoSync === true;
    const head = `blueprint ${str(bp.name) || '(unnamed)'}: ${status || 'unknown'}, auto sync ${auto ? 'on' : 'off'}`;
    if (!auto) {
      return failed(
        'Render sync',
        t.name,
        'Auto Sync is off, so render.yaml changes are not deployed',
        'turn Auto Sync on in the Blueprint settings in Render',
        [head],
      );
    }
    if (status === 'error') {
      return failed(
        'Render sync',
        t.name,
        'the last blueprint sync failed',
        'open the Blueprint in Render for the error, fix render.yaml and push',
        [head],
      );
    }
    const services = (await get(ctx, key, '/services?limit=100')) as unknown[];
    const details = [head];
    for (const s of services
      .map((i) => rec(rec(i).service ?? i))
      .filter((x) => REPO.test(str(x.repo)))) {
      details.push(`service ${str(s.name)} (${str(s.type)})`);
      const vars = (await get(ctx, key, `/services/${str(s.id)}/env-vars?limit=100`)) as unknown[];
      const empty = vars
        .map((v) => rec(rec(v).envVar ?? v))
        .filter((v) => str(v.value) === '' && v.generateValue !== true)
        .map((v) => str(v.key));
      if (empty.length) details.push(`unset variables on ${str(s.name)}: ${empty.join(', ')}`);
    }
    return status === 'syncing'
      ? applied('Render sync', t.name, [...details, 'a sync is still running'])
      : upToDate('Render sync', t.name, details);
  } catch (e) {
    return failed(
      'Render sync',
      t.name,
      redact(errText(e), ctx.masked),
      'check RENDER_API_KEY and that Render is reachable, then re-run',
    );
  }
}

export const skipRender = (t: Target, what = 'sync'): Result =>
  skipped(`Render blueprint ${what}`, t.name, 'render.yaml did not change');
