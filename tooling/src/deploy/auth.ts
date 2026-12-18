import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { type Ctx, errText, mask, redact } from './runner.js';
import { applied, failed, type Result, upToDate } from './summary.js';
import type { Target } from './targets.js';

type Json = Record<string, unknown>;

/** Removes // and block comments (outside strings) and trailing commas from JSONC. */
export function stripJsonc(text: string): string {
  let out = '';
  let inStr = false;
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    const n = text.charAt(i + 1);
    if (inStr) {
      out += c;
      if (c === '\\') out += text.charAt(++i);
      else if (c === '"') inStr = false;
    } else if (c === '"') {
      inStr = true;
      out += c;
    } else if (c === '/' && n === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      out += '\n';
    } else if (c === '/' && n === '*') {
      i += 2;
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i++;
      i++;
    } else out += c;
  }
  return out.replace(/,(\s*[}\]])/g, '$1');
}

const ENV_REF = /^env\(([A-Z0-9_]+)\)$/;

export interface Wanted {
  /** Management API field to value. Secret fields are kept apart so they are never compared or printed. */
  plain: Record<string, string | number | boolean>;
  secret: Record<string, string>;
  missing: string[];
}

/** Email templates the dev block may declare (spec 053), by their Management API names. */
const TEMPLATES = ['magic_link', 'confirmation'] as const;

/** The email block: code length, and each template's subject and file (read from `root`). */
function wantedEmail(email: Json, root: string, plain: Wanted['plain']): void {
  if (typeof email.otp_length === 'number') plain.mailer_otp_length = email.otp_length;
  const templates = (email.template ?? {}) as Json;
  for (const name of TEMPLATES) {
    const tpl = (templates[name] ?? {}) as Json;
    if (typeof tpl.subject === 'string') plain[`mailer_subjects_${name}`] = tpl.subject;
    if (typeof tpl.content_path === 'string') {
      const file = resolve(root, tpl.content_path);
      try {
        plain[`mailer_templates_${name}_content`] = readFileSync(file, 'utf8');
      } catch {
        throw new Error(`template ${tpl.content_path} for ${name} is missing`);
      }
    }
  }
}

/** Reads the `remotes.<target>.auth` block and maps only its declared keys to API fields. */
export function wantedAuth(ctx: Ctx, t: Target, configText: string, root = '.'): Wanted {
  const cfg = JSON.parse(stripJsonc(configText)) as Json;
  const remote = ((cfg.remotes as Json | undefined)?.[t.name] ?? {}) as Json;
  const auth = (remote.auth ?? {}) as Json;
  const w: Wanted = { plain: {}, secret: {}, missing: [] };
  const resolve = (v: unknown): string | undefined => {
    if (typeof v !== 'string') return undefined;
    const name = ENV_REF.exec(v)?.[1];
    if (name === undefined) return v;
    const value = ctx.env[name];
    if (value) mask(ctx, value);
    else w.missing.push(name);
    return value;
  };
  if (typeof auth.site_url === 'string') w.plain.site_url = auth.site_url;
  if (Array.isArray(auth.additional_redirect_urls)) {
    w.plain.uri_allow_list = (auth.additional_redirect_urls as string[]).join(',');
  }
  if (typeof auth.enable_manual_linking === 'boolean') {
    w.plain.security_manual_linking_enabled = auth.enable_manual_linking;
  }
  wantedEmail((auth.email ?? {}) as Json, root, w.plain);
  // Spec 096: the invite-only check Auth runs before it creates an account.
  const hook = ((auth.hook as Json | undefined)?.before_user_created ?? {}) as Json;
  if (typeof hook.enabled === 'boolean') w.plain.hook_before_user_created_enabled = hook.enabled;
  if (typeof hook.uri === 'string') w.plain.hook_before_user_created_uri = hook.uri;
  const google = ((auth.external as Json | undefined)?.google ?? {}) as Json;
  if (typeof google.enabled === 'boolean') w.plain.external_google_enabled = google.enabled;
  const id = resolve(google.client_id);
  if (id !== undefined) w.plain.external_google_client_id = id;
  const secret = resolve(google.secret);
  if (secret !== undefined) w.secret.external_google_secret = secret;
  return w;
}

const SECRETISH = new Set(['external_google_client_id']);
/** Whole email templates are too long to print; say only that they changed. */
const quiet = (key: string): boolean => SECRETISH.has(key) || key.startsWith('mailer_templates_');

export async function auth(
  ctx: Ctx,
  t: Target,
  configPath = 'supabase/config.jsonc',
): Promise<Result> {
  const token = ctx.env[t.accessTokenSecret];
  if (!token) {
    return failed(
      'Auth config',
      t.name,
      `missing secrets: ${t.accessTokenSecret}`,
      `set ${t.accessTokenSecret} in GitHub, Settings, Secrets and variables, Actions, then re-run`,
    );
  }
  mask(ctx, token);
  let wanted: Wanted;
  try {
    // Paths in the config (email templates) are relative to the folder holding supabase/.
    wanted = wantedAuth(
      ctx,
      t,
      readFileSync(configPath, 'utf8'),
      resolve(dirname(configPath), '..'),
    );
  } catch (e) {
    return failed(
      'Auth config',
      t.name,
      `cannot read ${configPath}: ${errText(e)}`,
      'fix supabase/config.jsonc (run `supabase config validate`)',
    );
  }
  if (wanted.missing.length) {
    const names = [...new Set(wanted.missing)].join(', ');
    return failed(
      'Auth config',
      t.name,
      `missing secrets: ${names}`,
      `set ${names} in GitHub, Settings, Secrets and variables, Actions, then re-run`,
    );
  }
  const url = `https://api.supabase.com/v1/projects/${t.projectRef}/config/auth`;
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  try {
    const cur = await ctx.http(url, { headers });
    if (cur.status !== 200)
      throw new Error(`Supabase API answered ${cur.status} when reading auth settings`);
    const now = JSON.parse(cur.text) as Json;
    const patch: Record<string, unknown> = {};
    const details: string[] = [];
    for (const [k, v] of Object.entries(wanted.plain)) {
      if (now[k] === v) continue;
      patch[k] = v;
      details.push(quiet(k) ? `${k} changed` : `${k}: ${String(now[k])} -> ${String(v)}`);
    }
    for (const [k, v] of Object.entries(wanted.secret)) {
      patch[k] = v;
      details.push(`${k} re-sent (write-only, never compared or printed)`);
    }
    if (Object.keys(patch).length === 0)
      return upToDate('Auth config', t.name, ['every declared setting already matches']);
    const done = await ctx.http(url, { method: 'PATCH', headers, body: JSON.stringify(patch) });
    if (done.status < 200 || done.status > 299)
      throw new Error(`Supabase API answered ${done.status} when writing auth settings`);
    return applied('Auth config', t.name, details);
  } catch (e) {
    return failed(
      'Auth config',
      t.name,
      redact(errText(e), ctx.masked),
      `check ${t.accessTokenSecret}, then re-run (re-running is safe)`,
    );
  }
}
