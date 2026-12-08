import { appendFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export interface Decision {
  run: boolean;
  reason: string;
}

export const DEV_MIGRATE = ['SUPABASE_ACCESS_TOKEN', 'SUPABASE_DB_PASSWORD_DEV'];
export const PROD_MIGRATE = [
  'SUPABASE_ACCESS_TOKEN',
  'SUPABASE_DB_PASSWORD_PROD',
  'SUPABASE_PROJECT_REF_PROD',
];
export const PROD_HOOKS = ['RENDER_DEPLOY_HOOKS_PROD'];
export const PROD_WEB = ['VERCEL_TOKEN', 'VERCEL_ORG_ID', 'VERCEL_PROJECT_ID_PROD'];

const missing = (needed: string[], present: string[]): string[] =>
  needed.filter((n) => !present.includes(n));

function needSecrets(needed: string[], present: string[]): Decision {
  const gone = missing(needed, present);
  return gone.length
    ? { run: false, reason: `missing secrets: ${gone.join(', ')}` }
    : { run: true, reason: 'ok' };
}

export function planDevDeploy(present: string[], migrations: number): { migrate: Decision } {
  const secrets = needSecrets(DEV_MIGRATE, present);
  if (!secrets.run) return { migrate: secrets };
  if (migrations === 0) return { migrate: { run: false, reason: 'no migrations to apply' } };
  return { migrate: secrets };
}

export type ReleasePlan = {
  migrate: Decision;
  migrations: boolean;
  hooks: Decision;
  web: Decision;
};

/** Each prod step runs only when its own secrets and every earlier step's secrets are present. */
export function planRelease(present: string[], migrations: number): ReleasePlan {
  const migrate = needSecrets(PROD_MIGRATE, present);
  const chain = (own: string[], upstream: Decision, name: string): Decision =>
    upstream.run ? needSecrets(own, present) : { run: false, reason: `${name} is not configured` };
  const hooks = chain(PROD_HOOKS, migrate, 'prod migrations');
  const web = chain(PROD_WEB, hooks, 'prod worker hooks');
  return { migrate, migrations: migrations > 0, hooks, web };
}

export function countMigrations(dir: string): number {
  if (!existsSync(dir)) return 0;
  return readdirSync(dir).filter((f) => f.endsWith('.sql')).length;
}

export function formatPlan(plan: Record<string, Decision | boolean>): string[] {
  return Object.entries(plan).flatMap(([key, value]) =>
    typeof value === 'boolean'
      ? [`${key}=${value}`]
      : [`${key}=${value.run}`, `${key}_reason=${value.reason}`],
  );
}

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
}

export async function main(args: string[], root = '.'): Promise<number> {
  const workflow = flag(args, '--workflow');
  const present = (flag(args, '--present') ?? '').split(',').filter(Boolean);
  const migrations = countMigrations(
    flag(args, '--migrations-dir') ?? join(root, 'supabase/migrations'),
  );
  let plan: Record<string, Decision | boolean>;
  if (workflow === 'deploy-dev') plan = planDevDeploy(present, migrations);
  else if (workflow === 'release') plan = planRelease(present, migrations);
  else throw new Error('deploy-plan needs --workflow deploy-dev|release');
  const lines = formatPlan(plan).join('\n') + '\n';
  const out = args.includes('--github-output') ? process.env.GITHUB_OUTPUT : undefined;
  if (out) appendFileSync(out, lines);
  else process.stdout.write(lines);
  return 0;
}
