import { type Ctx, errText, mask, redact, tail } from './runner.js';
import { applied, failed, type Result } from './summary.js';
import { missingSecrets, type Target } from './targets.js';

/** Edge Functions in supabase/functions, deployed on every change (spec 089, spec 096). */
export const FUNCTIONS = ['gmail-approval', 'invitations'];

const NAME = 'Edge Functions';

/** The function secrets, by the GitHub secret each one comes from. */
function functionSecrets(ctx: Ctx, t: Target): { name: string; value: string }[] {
  return [
    { name: 'GOOGLE_CLIENT_ID', value: ctx.env[t.googleIdSecret] as string },
    { name: 'GOOGLE_CLIENT_SECRET', value: ctx.env[t.googleSecretSecret] as string },
    { name: 'RESEND_API_KEY', value: ctx.env[t.resendSecret] as string },
    { name: 'APP_URL', value: t.appUrl },
  ];
}

/**
 * Sets the functions' secrets through the Management API (values never on a command line),
 * then deploys each function with `supabase functions deploy --use-api --yes` (no Docker; bundles
 * files from outside supabase/, here packages/gmail-edge and packages/invite-edge).
 */
export async function functions(ctx: Ctx, t: Target): Promise<Result> {
  const gone = missingSecrets(ctx.env, [
    t.accessTokenSecret,
    t.googleIdSecret,
    t.googleSecretSecret,
    t.resendSecret,
  ]);
  if (gone.length) {
    return failed(
      NAME,
      t.name,
      `missing secrets: ${gone.join(', ')}`,
      `set ${gone.join(' and ')} in GitHub, Settings, Secrets and variables, Actions, then re-run`,
    );
  }
  const token = ctx.env[t.accessTokenSecret] as string;
  mask(ctx, token);
  const secrets = functionSecrets(ctx, t);
  for (const s of secrets) if (s.name !== 'APP_URL') mask(ctx, s.value);
  try {
    const r = await ctx.http(`https://api.supabase.com/v1/projects/${t.projectRef}/secrets`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(secrets),
    });
    if (r.status !== 200 && r.status !== 201)
      throw new Error(`Supabase API answered ${r.status} when setting the function secrets`);
  } catch (e) {
    return failed(
      NAME,
      t.name,
      redact(errText(e), ctx.masked),
      `give ${t.accessTokenSecret} the Edge Functions secrets write permission, then re-run (nothing was deployed)`,
    );
  }
  const done = [`secrets set: ${secrets.map((s) => s.name).join(', ')}`];
  for (const fn of FUNCTIONS) {
    const r = ctx.run(
      'supabase',
      ['functions', 'deploy', fn, '--use-api', `--remote=${t.projectRef}`, '--yes'],
      { SUPABASE_ACCESS_TOKEN: token },
    );
    if (r.code !== 0) {
      return failed(
        NAME,
        t.name,
        tail(ctx, r),
        `fix the function (run \`supabase functions deploy ${fn} --use-api\` against a test project) or give ${t.accessTokenSecret} the Edge Functions write permission, then re-run`,
        done,
      );
    }
    done.push(`deployed ${fn}`);
  }
  return applied(NAME, t.name, done);
}
