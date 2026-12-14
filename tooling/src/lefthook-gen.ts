import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatFailure } from './message.js';
import { loadScopes, SCOPES_FILE, type ScopeConfig } from './scopes.js';

const here = dirname(fileURLToPath(import.meta.url));
export const TEMPLATE_FILE = resolve(here, '..', 'lefthook.template.yml');
export const OUT_FILE = resolve(here, '..', '..', 'lefthook.yml');
const HEADER =
  '# GENERATED from tooling/lefthook.template.yml and tooling/scopes.yaml.\n' +
  '# Do not edit by hand. Regenerate with: pnpm gate lefthook --write\n';

/** Globs of every scope whose change should trigger the named scope's checks. */
export function triggerGlobs(name: string, cfg: ScopeConfig): string[] {
  const out: string[] = [];
  for (const [other, s] of Object.entries(cfg.scopes)) {
    if (other === name || (s.all && !s.except?.includes(name)) || s.also?.includes(name))
      out.push(...s.paths);
  }
  out.push(...(cfg.scopes[name]?.triggers ?? []));
  return [...new Set(out)];
}

/** The `ci-only:` section is read by CI (ci-run) and never reaches lefthook.yml. */
export function stripCiOnly(template: string): string {
  const i = template.search(/^ci-only:/m);
  return i < 0 ? template : template.slice(0, i).trimEnd() + '\n';
}

export function render(template: string, cfg: ScopeConfig): string {
  const body = stripCiOnly(template).replace(/\{\{scope:([\w-]+)\}\}/g, (_m, name: string) => {
    if (!cfg.scopes[name]) throw new Error(`template uses unknown scope "${name}"`);
    const globs = triggerGlobs(name, cfg);
    return `'${globs.length === 1 ? globs[0] : `{${globs.join(',')}}`}'`;
  });
  return HEADER + body;
}

export function checkDrift(template: string, current: string, cfg: ScopeConfig): boolean {
  return render(template, cfg) === current;
}

export interface Paths {
  scopesFile: string;
  templateFile: string;
  outFile: string;
}

export async function main(
  args: string[],
  paths: Paths = { scopesFile: SCOPES_FILE, templateFile: TEMPLATE_FILE, outFile: OUT_FILE },
): Promise<number> {
  const mode = args[0];
  if (mode !== '--write' && mode !== '--check') {
    console.error('Usage: pnpm gate lefthook --write | --check');
    return 2;
  }
  const cfg = loadScopes(paths.scopesFile);
  const template = readFileSync(paths.templateFile, 'utf8');
  if (mode === '--write') {
    writeFileSync(paths.outFile, render(template, cfg));
    console.log('lefthook.yml regenerated.');
    return 0;
  }
  const current = existsSync(paths.outFile) ? readFileSync(paths.outFile, 'utf8') : '';
  if (checkDrift(template, current, cfg)) return 0;
  console.error(
    formatFailure({
      check: 'lefthook.yml drift (scopes.yaml or the template changed without regenerating)',
      reproduce: 'pnpm gate lefthook --check',
      fix: [
        'Run: pnpm gate lefthook --write',
        'Stage lefthook.yml with the change that caused the drift.',
      ],
      doNot: ['edit lefthook.yml by hand'],
    }),
  );
  return 1;
}
