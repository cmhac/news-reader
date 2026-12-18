export type Automation = 'migrations' | 'render' | 'seed' | 'auth' | 'functions';
export const AUTOMATIONS: Automation[] = ['migrations', 'render', 'seed', 'auth', 'functions'];

const MATCH: Record<Automation, (file: string) => boolean> = {
  migrations: (f) => f.startsWith('supabase/migrations/'),
  render: (f) => f === 'render.yaml',
  seed: (f) => f.startsWith('services/source-admin/seed/'),
  auth: (f) => f === 'supabase/config.jsonc',
  // Spec 089 and 096: the Edge Functions and the packages they bundle.
  functions: (f) =>
    f.startsWith('supabase/functions/') ||
    f.startsWith('packages/gmail-edge/src/') ||
    f.startsWith('packages/invite-edge/src/'),
};

/** Which automations a push's changed files call for. `force` (a manual start) calls for all. */
export function changeSet(files: string[], force = false): Record<Automation, boolean> {
  return Object.fromEntries(AUTOMATIONS.map((a) => [a, force || files.some(MATCH[a])])) as Record<
    Automation,
    boolean
  >;
}

const ZERO = /^0+$/;

/** Files changed between two commits; null when the range cannot be known (new branch, bad SHA). */
export function filesBetween(
  run: (cmd: string, args: string[]) => { code: number; stdout: string },
  before: string,
  after: string,
): string[] | null {
  if (!before || ZERO.test(before)) return null;
  const r = run('git', ['diff', '--name-only', `${before}..${after}`]);
  return r.code === 0 ? r.stdout.split('\n').filter(Boolean) : null;
}
