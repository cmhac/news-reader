import { type Ctx, mask } from '../deploy/runner.js';
import { target } from '../deploy/targets.js';

export interface WebSettings {
  url: string;
  key: string;
  /** Set when the legacy anon key was used because the project has no publishable key. */
  notice: string;
}

type Key = { name?: unknown; type?: unknown; api_key?: unknown };

/**
 * The dev web build's Supabase address and publishable key (spec 031, R6), read with the
 * existing dev access token. The key is masked before anything else can print it.
 */
export async function webSettings(ctx: Ctx): Promise<WebSettings> {
  const t = target('dev');
  const token = ctx.env[t.accessTokenSecret];
  if (!token) {
    throw new Error(
      `${t.accessTokenSecret} is not set: the build cannot read the dev web settings`,
    );
  }
  const r = await ctx.http(
    `https://api.supabase.com/v1/projects/${t.projectRef}/api-keys?reveal=true`,
    { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } },
  );
  if (r.status !== 200) {
    throw new Error(`Supabase API answered ${r.status} when reading the dev project's keys`);
  }
  const keys = JSON.parse(r.text) as Key[];
  const value = (k: Key | undefined) => (typeof k?.api_key === 'string' ? k.api_key : '');
  let key = value(keys.find((k) => k.type === 'publishable'));
  let notice = '';
  if (!key) {
    key = value(keys.find((k) => k.name === 'anon'));
    notice = key ? 'the dev project has no publishable key; using its legacy anon key' : '';
  }
  if (!key) throw new Error('the dev project has no publishable or anon key');
  mask(ctx, key);
  return { url: `https://${t.projectRef}.supabase.co`, key, notice };
}
