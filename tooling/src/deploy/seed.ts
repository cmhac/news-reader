import { type Ctx, errText, mask, redact, tail } from './runner.js';
import { applied, failed, type Result, upToDate } from './summary.js';
import { missingSecrets, type Target } from './targets.js';

const CMD = ['run', 'source-admin', 'seed', 'import'];
const LINE = /^(add|update|unchanged)\s/;
const TOTALS = /added (\d+), updated (\d+), unchanged (\d+)/;

type Json = Record<string, unknown>;

/** The dev project's service key, fetched with the access token and masked at once. */
async function serviceKey(ctx: Ctx, t: Target): Promise<string> {
  const r = await ctx.http(
    `https://api.supabase.com/v1/projects/${t.projectRef}/api-keys?reveal=true`,
    {
      headers: {
        Authorization: `Bearer ${ctx.env.SUPABASE_ACCESS_TOKEN as string}`,
        Accept: 'application/json',
      },
    },
  );
  if (r.status !== 200)
    throw new Error(`Supabase API answered ${r.status} when reading the project keys`);
  const keys = JSON.parse(r.text) as Json[];
  const k = keys.find((x) => x.name === 'service_role') ?? keys.find((x) => x.type === 'secret');
  const value = typeof k?.api_key === 'string' ? k.api_key : '';
  if (!value) throw new Error('the project has no service or secret key to import with');
  mask(ctx, value);
  return value;
}

export async function seed(ctx: Ctx, t: Target): Promise<Result> {
  const gone = missingSecrets(ctx.env, ['SUPABASE_ACCESS_TOKEN']);
  if (gone.length) {
    return failed(
      'Source seed',
      t.name,
      `missing secrets: ${gone.join(', ')}`,
      'set SUPABASE_ACCESS_TOKEN in GitHub, Settings, Secrets and variables, Actions, then re-run',
    );
  }
  const check = ctx.run('uv', [...CMD, '--offline']);
  if (check.code !== 0) {
    return failed(
      'Source seed',
      t.name,
      tail(ctx, check),
      'fix services/source-admin/seed/sources.yaml (run `uv run source-admin seed import --offline`); nothing was written',
    );
  }
  let key: string;
  try {
    key = await serviceKey(ctx, t);
  } catch (e) {
    return failed(
      'Source seed',
      t.name,
      redact(errText(e), ctx.masked),
      'check SUPABASE_ACCESS_TOKEN, then re-run',
    );
  }
  const env = {
    SUPABASE_URL: `https://${t.projectRef}.supabase.co`,
    SUPABASE_SERVICE_ROLE_KEY: key,
  };
  const dry = ctx.run('uv', [...CMD, '--dry-run'], env);
  if (dry.code !== 0) {
    return failed(
      'Source seed',
      t.name,
      tail(ctx, dry),
      'the dev database may be missing tables; confirm migrations ran, then re-run (nothing was written)',
    );
  }
  const plan = dry.stdout
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const odd = plan.filter((l) => !LINE.test(l) && !TOTALS.test(l));
  if (odd.length) {
    return failed(
      'Source seed',
      t.name,
      `unexpected import output: ${redact(odd[0] as string, ctx.masked)}`,
      'the seed sync only adds and updates; check the source-admin version, nothing was written',
    );
  }
  const totalsLine = String(plan.at(-1));
  const totals = TOTALS.exec(totalsLine);
  const changes = plan.filter((l) => /^(add|update)\s/.test(l));
  if (!totals || changes.length !== Number(totals[1]) + Number(totals[2])) {
    return failed(
      'Source seed',
      t.name,
      'the import plan did not add up',
      'run `uv run source-admin seed import --dry-run` locally; nothing was written',
    );
  }
  if (changes.length === 0) return upToDate('Source seed', t.name, [totalsLine]);
  const real = ctx.run('uv', CMD, env);
  if (real.code !== 0) {
    return failed(
      'Source seed',
      t.name,
      tail(ctx, real),
      'fix the cause and re-run; the import is idempotent',
      changes,
    );
  }
  return applied('Source seed', t.name, [...changes, totalsLine]);
}
