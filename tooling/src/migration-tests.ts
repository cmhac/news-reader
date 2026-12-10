import { changedSince } from './changed-files.js';
import { formatFailure } from './message.js';

const MIGRATIONS = 'supabase/migrations/';
const TESTS = 'supabase/tests/';

export interface MigrationTestsDeps {
  changedFiles: (base: string) => string[];
}

/* v8 ignore next */
const real: MigrationTestsDeps = { changedFiles: (base) => changedSince(base) };

/** Splits the branch's changed files into migrations and database test files. */
export function check(files: string[]): { migrations: string[]; tests: string[] } {
  return {
    migrations: files.filter((f) => f.startsWith(MIGRATIONS)),
    tests: files.filter((f) => f.startsWith(TESTS)),
  };
}

export function parseArgs(argv: string[]): { base: string } | null {
  if (argv.length !== 2 || argv[0] !== '--base' || !argv[1]) return null;
  return { base: argv[1] };
}

/**
 * Fails when the branch changes a migration but no database test (spec 021, FR-013). It compares
 * the whole branch with its merge base, so a migration and its test may land in separate commits.
 */
export async function main(argv: string[], deps: MigrationTestsDeps = real): Promise<number> {
  const args = parseArgs(argv);
  if (!args) {
    console.error('Usage: pnpm gate migration-tests --base REF');
    return 2;
  }
  const { migrations, tests } = check(deps.changedFiles(args.base));
  if (migrations.length === 0) {
    console.log('migration-tests: no migration changed');
    return 0;
  }
  if (tests.length > 0) {
    console.log(
      `migration-tests: ${migrations.length} migration(s) changed with ${tests.length} database test file(s)`,
    );
    return 0;
  }
  console.error(
    formatFailure({
      check: 'Migration tests: migrations changed without a database test',
      reproduce: `pnpm gate migration-tests --base ${args.base}`,
      fix: [
        `Changed migrations:\n${migrations.map((f) => `     ${f}`).join('\n')}`,
        'Add or update a pgTAP test in supabase/tests/database/ that proves the change (see the db-migration skill).',
      ],
      doNot: ['add an empty or unrelated test file to get past this check'],
    }),
  );
  return 1;
}
