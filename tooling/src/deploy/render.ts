import { type Ctx, errText, mask, redact } from './runner.js';
import { applied, failed, type Result, skipped, upToDate } from './summary.js';
import type { Target } from './targets.js';

const API = 'https://api.render.com/v1';
const REPO = /cmhac\/news-reader/;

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

const VALIDATION = 'Render blueprint validation';

/** `render.yaml` as a multipart form for Render's Validate Blueprint endpoint. */
function form(ownerId: string, yaml: string): { type: string; body: string } {
  let boundary = 'news-reader-render-yaml';
  while (yaml.includes(boundary)) boundary += 'x';
  const part = (head: string, value: string) => `--${boundary}\r\n${head}\r\n\r\n${value}\r\n`;
  return {
    type: `multipart/form-data; boundary=${boundary}`,
    body:
      part('Content-Disposition: form-data; name="ownerId"', ownerId) +
      part(
        'Content-Disposition: form-data; name="file"; filename="render.yaml"\r\nContent-Type: application/yaml',
        yaml,
      ) +
      `--${boundary}--\r\n`,
  };
}

/**
 * Render's own validator, through its API, for the committed `render.yaml`. The validator checks
 * the file against a workspace, so it needs RENDER_API_KEY (Chris, Dec 9, 2026: the pinned CLI
 * refuses without a workspace). The workspace is the owner of this repository's Render services.
 * It changes nothing in Render. Without the key (a pull request from a fork) it skips.
 */
export async function validate(ctx: Ctx, t: Target): Promise<Result> {
  const key = ctx.env.RENDER_API_KEY;
  if (!key) return skipped(VALIDATION, t.name, 'secrets not available: RENDER_API_KEY');
  mask(ctx, key);
  const file = ctx.run('git', ['show', 'HEAD:render.yaml']);
  if (file.code !== 0) {
    return failed(
      VALIDATION,
      t.name,
      'render.yaml could not be read from the commit',
      'restore render.yaml at the repository root, then push again',
    );
  }
  try {
    const services = (await get(ctx, key, '/services?limit=100')) as unknown[];
    const ownerId = services
      .map((i) => rec(rec(i).service ?? i))
      .filter((x) => REPO.test(str(x.repo)))
      .map((x) => str(x.ownerId))
      .find((id) => id !== '');
    if (!ownerId) {
      return failed(
        VALIDATION,
        t.name,
        'no Render service of cmhac/news-reader tells which workspace to validate against',
        'check that RENDER_API_KEY may read services and that the Blueprint is linked; see docs/setup/manual-setup.md',
      );
    }
    const f = form(ownerId, file.stdout);
    const r = await ctx.http(`${API}/blueprints/validate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        Accept: 'application/json',
        'Content-Type': f.type,
      },
      body: f.body,
    });
    if (r.status !== 200) {
      return failed(
        VALIDATION,
        t.name,
        `Render API /blueprints/validate answered ${r.status}`,
        'check that RENDER_API_KEY is valid and may validate Blueprints in this workspace, then re-run',
      );
    }
    const verdict = rec(JSON.parse(r.text) as unknown);
    if (verdict.valid !== true) {
      const errors = (Array.isArray(verdict.errors) ? verdict.errors : []).map((e) => {
        const x = rec(e);
        const where = [str(x.path), typeof x.line === 'number' ? `line ${x.line}` : '']
          .filter(Boolean)
          .join(' ');
        const what = str(x.error) || '(no message)';
        return where ? `${where}: ${what}` : what;
      });
      return failed(
        VALIDATION,
        t.name,
        redact(errors.join(' | '), ctx.masked) ||
          'Render said the file is not valid and gave no reason',
        'fix render.yaml where Render points, then push again',
      );
    }
    const actions = rec(verdict.plan).totalActions;
    return upToDate(VALIDATION, t.name, [
      'render.yaml is valid',
      ...(typeof actions === 'number' ? [`Render would make ${actions} changes on sync`] : []),
    ]);
  } catch (e) {
    return failed(
      VALIDATION,
      t.name,
      redact(errText(e), ctx.masked),
      'check RENDER_API_KEY and that Render is reachable, then re-run',
    );
  }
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
