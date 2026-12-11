import { createGitHub, type GitHub } from './github.js';

/**
 * Spec 032: keep the repository's GitHub Actions cache use at or under a budget (7 GB, Chris,
 * Dec 10, 2026). Run by .github/workflows/cache-cleanup.yml when a pull request closes and daily.
 */

/** One entry of GET /repos/{repo}/actions/caches (spec 032 data-model.md "Cache entry"). */
export interface CacheEntry {
  id: number;
  key: string;
  ref: string;
  size_in_bytes: number;
  last_accessed_at: string;
}

export interface Deletion {
  entry: CacheEntry;
  reason: 'closed-pr' | 'over-budget';
}

export interface BudgetPlan {
  before: number;
  after: number;
  deletions: Deletion[];
}

export const MAIN_REF = 'refs/heads/main';

const total = (caches: CacheEntry[]) => caches.reduce((n, c) => n + c.size_in_bytes, 0);
const byAccess = (a: CacheEntry, b: CacheEntry) =>
  Date.parse(a.last_accessed_at) - Date.parse(b.last_accessed_at);

/**
 * Every cache of the closed pull request goes first. Then, while over budget, the least recently
 * used cache goes, taking caches of other refs before any of main's.
 */
export function planBudget(
  caches: CacheEntry[],
  opts: { maxBytes: number; closedPr?: number },
): BudgetPlan {
  const before = total(caches);
  const closedRef = opts.closedPr === undefined ? null : `refs/pull/${opts.closedPr}/merge`;
  const deletions: Deletion[] = caches
    .filter((c) => c.ref === closedRef)
    .sort(byAccess)
    .map((entry) => ({ entry, reason: 'closed-pr' }));
  let after = before - total(deletions.map((d) => d.entry));
  const rest = caches.filter((c) => c.ref !== closedRef);
  const order = [
    ...rest.filter((c) => c.ref !== MAIN_REF).sort(byAccess),
    ...rest.filter((c) => c.ref === MAIN_REF).sort(byAccess),
  ];
  for (const entry of order) {
    if (after <= opts.maxBytes) break;
    deletions.push({ entry, reason: 'over-budget' });
    after -= entry.size_in_bytes;
  }
  return { before, after, deletions };
}

export interface CacheIo {
  hasToken: boolean;
  list: () => Promise<CacheEntry[]>;
  remove: (id: number) => Promise<void>;
  log: (line: string) => void;
}

/** Reads every page of the repository's caches and deletes by id through the REST API. */
export function githubIo(gh: GitHub, token: string, log: (line: string) => void): CacheIo {
  return {
    hasToken: token !== '',
    list: async () => {
      const out: CacheEntry[] = [];
      let next: string | null = `/repos/${gh.repo}/actions/caches?per_page=100`;
      while (next) {
        const page: { data: unknown; next: string | null } = await gh.getRaw(next);
        out.push(...(page.data as { actions_caches: CacheEntry[] }).actions_caches);
        next = page.next;
      }
      return out;
    },
    // An entry GitHub already evicted is gone, which is what we wanted.
    remove: (id) => gh.del(`/repos/${gh.repo}/actions/caches/${id}`, { ignoreNotFound: true }),
    log,
  };
}

/* v8 ignore start */
const realIo = (): CacheIo => {
  const token = process.env.GITHUB_TOKEN ?? '';
  return githubIo(createGitHub({ token, repo: process.env.GITHUB_REPOSITORY ?? '' }), token, (l) =>
    console.log(l),
  );
};
/* v8 ignore stop */

const gb = (bytes: number) => `${(bytes / 1e9).toFixed(2)} GB`;
const USAGE = 'Usage: pnpm gate cache-budget --max-gb <number> [--closed-pr <number>] [--dry-run]';

export async function main(argv: string[], io: CacheIo = realIo()): Promise<number> {
  const get = (f: string) => {
    const i = argv.indexOf(f);
    return i >= 0 ? (argv[i + 1] ?? '') : undefined;
  };
  const maxGb = Number(get('--max-gb'));
  const prArg = get('--closed-pr');
  const closedPr = prArg ? Number(prArg) : undefined;
  if (!(maxGb > 0) || (closedPr !== undefined && !Number.isInteger(closedPr))) {
    io.log(USAGE);
    return 2;
  }
  if (!io.hasToken) {
    io.log('cache-budget needs GITHUB_TOKEN (with actions: write) and GITHUB_REPOSITORY.');
    return 2;
  }
  const dryRun = argv.includes('--dry-run');
  const caches = await io.list();
  const plan = planBudget(caches, { maxBytes: maxGb * 1e9, closedPr });
  io.log(`Cache use before: ${gb(plan.before)} (${caches.length} caches)`);
  for (const { entry, reason } of plan.deletions) {
    if (!dryRun) await io.remove(entry.id);
    io.log(
      `${dryRun ? 'would delete' : 'deleted'} ${entry.key} (${entry.ref}, ${gb(entry.size_in_bytes)}, ${reason})`,
    );
  }
  io.log(`Cache use after: ${gb(plan.after)} (budget ${maxGb} GB)${dryRun ? ' (dry run)' : ''}`);
  return 0;
}
