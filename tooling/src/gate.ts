export type Command = (args: string[]) => Promise<number>;
export type Registry = Record<string, Command>;

/** Exit codes: 0 pass, 1 check failed, 2 tool or setup error (never a pass). */
export async function dispatch(argv: string[], registry: Registry): Promise<number> {
  const [name, ...rest] = argv;
  const cmd = name ? registry[name] : undefined;
  if (!cmd) {
    console.error(
      `Unknown gate command "${name ?? ''}". Known: ${Object.keys(registry).sort().join(', ')}`,
    );
    return 2;
  }
  try {
    return await cmd(rest);
  } catch (e) {
    console.error(`Gate "${name}" could not run: ${e instanceof Error ? e.message : String(e)}`);
    return 2;
  }
}

/* v8 ignore start */
const lazy =
  (file: string): Command =>
  async (args) =>
    (await import(file)).main(args);
export const registry: Registry = {
  scopes: lazy('./scopes-cli.js'),
  lefthook: lazy('./lefthook-gen.js'),
  coverage: lazy('./coverage-floor.js'),
  'diff-coverage': lazy('./diff-coverage.js'),
  snug: lazy('./snug-wrapper.js'),
  'recording-check': lazy('./recording-check.js'),
  'qa-report': lazy('./qa-report.js'),
  'push-guard': lazy('./push-guard.js'),
  'spec-check': lazy('./spec-check.js'),
  'feature-context': lazy('./feature-context.js'),
  run: lazy('./run.js'),
  'if-scope': lazy('./if-scope.js'),
  'ci-filters': lazy('./ci-filters.js'),
  'ci-run': lazy('./ci-run.js'),
  'ci-summary': lazy('./ci-summary.js'),
  'ci-reuse': lazy('./ci-reuse.js'),
  'ci-guards': lazy('./ci-guards.js'),
  'recording-link': lazy('./recording-link.js'),
  'main-integrity': lazy('./main-integrity.js'),
  'merge-audit': lazy('./merge-audit.js'),
  packages: lazy('./packages.js'),
  contracts: lazy('./contracts.js'),
  'migration-tests': lazy('./migration-tests.js'),
  selftest: lazy('./selftest.js'),
  'deploy-plan': lazy('./deploy/plan.js'),
  'deploy-dev': lazy('./deploy/dev-deploy.js'),
  secrets: lazy('./deploy/secrets-scan.js'),
  'deploy-config': lazy('./deploy/deploy-config.js'),
  'device-build': lazy('./device-build/cli.js'),
  'cache-budget': lazy('./cache-budget.js'),
  devcontainer: lazy('./devcontainer.js'),
  'ui-copy': lazy('./ui-copy.js'),
};
if (process.argv[1]?.endsWith('gate.ts')) {
  process.exit(await dispatch(process.argv.slice(2), registry));
}
/* v8 ignore stop */
