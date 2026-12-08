import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stringify } from 'yaml';
import { formatFailure } from './message.js';
import { triggerGlobs } from './lefthook-gen.js';
import { loadScopes, SCOPES_FILE, type ScopeConfig } from './scopes.js';

const here = dirname(fileURLToPath(import.meta.url));
export const FILTER_FILE = resolve(here, '..', '..', '.github', 'generated', 'paths-filter.yml');
const HEADER =
  '# GENERATED from tooling/scopes.yaml. Do not edit by hand.\n' +
  '# Regenerate with: pnpm gate ci-filters --write\n';

/**
 * The filter file for dorny/paths-filter: for each scope, every path whose change should
 * switch it on (its own paths, plus scopes that list it in `also`, plus `all` scopes). This
 * is the same rule lefthook.yml uses, so hooks and CI cannot disagree.
 */
export function renderFilters(cfg: ScopeConfig): string {
  const doc: Record<string, string[]> = {};
  for (const name of Object.keys(cfg.scopes)) {
    const globs = triggerGlobs(name, cfg);
    if (globs.length === 0) throw new Error(`scope "${name}" has no paths, so it can never match`);
    doc[name] = globs;
  }
  return HEADER + stringify(doc, { singleQuote: true });
}

export function checkFilters(current: string, cfg: ScopeConfig): boolean {
  return renderFilters(cfg) === current;
}

export async function main(
  args: string[],
  paths = { scopesFile: SCOPES_FILE, outFile: FILTER_FILE },
): Promise<number> {
  const mode = args[0];
  if (mode !== '--write' && mode !== '--check') {
    console.error('Usage: pnpm gate ci-filters --write | --check');
    return 2;
  }
  const cfg = loadScopes(paths.scopesFile);
  if (mode === '--write') {
    writeFileSync(paths.outFile, renderFilters(cfg));
    console.log('paths-filter.yml regenerated.');
    return 0;
  }
  let current: string;
  try {
    current = readFileSync(paths.outFile, 'utf8');
  } catch {
    current = '';
  }
  if (checkFilters(current, cfg)) return 0;
  console.error(
    formatFailure({
      check: 'CI path filters drift (scopes.yaml changed without regenerating)',
      reproduce: 'pnpm gate ci-filters --check',
      fix: ['Run: pnpm gate ci-filters --write', 'Commit .github/generated/paths-filter.yml.'],
      doNot: ['edit .github/generated/paths-filter.yml by hand'],
    }),
  );
  return 1;
}
