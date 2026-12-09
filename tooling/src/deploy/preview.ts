import { basename } from 'node:path';
import { connect, dryRun, MISMATCH_FIX, release } from './migrate.js';
import type { Ctx } from './runner.js';
import { failed, previewed, type Result, skipped } from './summary.js';
import { missingSecrets, type Target } from './targets.js';

export interface PreviewInput {
  /** `git diff --name-status base...HEAD -- supabase/migrations` lines. */
  changed: string[];
  /** True for a pull request from a branch of this repository. */
  sameRepo: boolean;
}

const status = (line: string): { code: string; file: string } => {
  const [code = '', ...rest] = line.split('\t');
  return { code: code.charAt(0), file: rest[rest.length - 1] ?? '' };
};

/** Read-only preview of what a pull request's migrations would do to dev. */
export async function preview(ctx: Ctx, t: Target, input: PreviewInput): Promise<Result> {
  const changes = input.changed.map(status).filter((c) => c.file.endsWith('.sql'));
  if (changes.length === 0) return skipped('Migration preview', t.name, 'no migration changed');
  if (!input.sameRepo) {
    return skipped(
      'Migration preview',
      t.name,
      'pull request from a fork has no access to secrets',
    );
  }
  const gone = missingSecrets(ctx.env, [t.accessTokenSecret]);
  if (gone.length) {
    return skipped('Migration preview', t.name, `secrets not available: ${gone.join(', ')}`);
  }
  // Token only, no database password. The temporary login is not the read-only kind: that role
  // may not switch to `postgres`, which `db push` does on connect even for a dry run. The preview
  // is read-only because the only command it runs is the dry run.
  const conn = await connect(ctx, t, false);
  if (conn.error) {
    return failed(
      'Migration preview',
      t.name,
      conn.error,
      'check the SUPABASE_ACCESS_TOKEN_DEV permissions, then re-run the check',
    );
  }
  let dry;
  try {
    dry = dryRun(ctx, conn);
  } finally {
    await release(ctx, t, conn);
  }
  if (dry.mismatch) return failed('Migration preview', t.name, dry.error, MISMATCH_FIX);
  if (dry.error) {
    return failed(
      'Migration preview',
      t.name,
      dry.error,
      'check the SUPABASE_ACCESS_TOKEN_DEV permissions (Database read and write), then re-run the check',
    );
  }
  const pending = new Set(dry.pending.map((p) => p.split('_')[0]));
  const problems: string[] = [];
  const notes: string[] = [];
  for (const c of changes) {
    const version = basename(c.file).split('_')[0] as string;
    if (c.code === 'A') {
      notes.push(
        pending.has(version) ? `pending: ${c.file}` : `new but not pending in dev: ${c.file}`,
      );
    } else if (pending.has(version)) {
      notes.push(`edited before it was applied: ${c.file}`);
    } else {
      problems.push(`${c.file} was already applied to dev and was edited or removed`);
    }
    if (c.code === 'A' && !pending.has(version)) {
      problems.push(
        `${c.file} is older than the newest migration applied to dev (rename it with a newer timestamp)`,
      );
    }
  }
  if (problems.length) {
    return failed(
      'Migration preview',
      t.name,
      problems.join('; '),
      'never edit an applied migration; add a new one with a timestamp newer than every applied migration',
      notes,
    );
  }
  return previewed('Migration preview', t.name, [
    ...notes,
    'nothing was applied: this is a preview',
  ]);
}
