import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkDrift, main, render, stripCiOnly, triggerGlobs } from '../src/lefthook-gen.js';
import { parseScopes } from '../src/scopes.js';

const cfg = parseScopes(`
scopes:
  frontend: { paths: ["apps/client/**"] }
  workers: { paths: ["services/**", "packages/w/**"] }
  contracts: { paths: ["packages/contracts/**"], also: [frontend] }
  tooling: { paths: ["tooling/**"], all: true }
`);

describe('triggerGlobs', () => {
  it('includes own paths, scopes that also-trigger it, and all-scopes', () => {
    expect(triggerGlobs('frontend', cfg)).toEqual([
      'apps/client/**',
      'packages/contracts/**',
      'tooling/**',
    ]);
  });
  it('uses a single glob without braces in render', () => {
    const one = parseScopes('scopes: { a: { paths: ["x/**"] } }');
    expect(render('glob: {{scope:a}}', one)).toContain("glob: 'x/**'");
  });
  it('joins several globs with braces', () => {
    expect(render('glob: {{scope:workers}}', cfg)).toContain(
      "'{services/**,packages/w/**,tooling/**}'",
    );
  });
  it('rejects an unknown scope placeholder', () => {
    expect(() => render('{{scope:zzz}}', cfg)).toThrow(/zzz/);
  });
});

describe('ci-only section and scope extras (spec 065)', () => {
  it('strips the ci-only section from the rendered hooks', () => {
    const tpl = 'pre-push:\n  jobs: []\n\n# note\nci-only:\n  jobs:\n    - name: x\n';
    expect(stripCiOnly(tpl)).toBe('pre-push:\n  jobs: []\n\n# note\n'.trimEnd() + '\n');
    expect(render(tpl, cfg)).not.toContain('ci-only');
    expect(stripCiOnly('a: 1\n')).toBe('a: 1\n');
  });
  it('lets an all-scope skip the scopes in except, and adds triggers', () => {
    const c = parseScopes(`
scopes:
  frontend: { paths: ["apps/client/**"], triggers: ["tooling/snug/**"] }
  workers: { paths: ["services/**"] }
  tooling: { paths: ["tooling/**"], all: true, except: [frontend] }
`);
    expect(triggerGlobs('frontend', c)).toEqual(['apps/client/**', 'tooling/snug/**']);
    expect(triggerGlobs('workers', c)).toEqual(['services/**', 'tooling/**']);
  });
});

describe('checkDrift', () => {
  const tpl = 'jobs:\n  glob: {{scope:frontend}}\n';
  it('passes when the file matches the render', () => {
    expect(checkDrift(tpl, render(tpl, cfg), cfg)).toBe(true);
  });
  it('fails when the file differs', () => {
    expect(checkDrift(tpl, 'stale', cfg)).toBe(false);
  });
});

describe('main', () => {
  const setup = () => {
    const d = mkdtempSync(join(tmpdir(), 'lh-'));
    writeFileSync(join(d, 'scopes.yaml'), 'scopes: { a: { paths: ["x/**"] } }');
    writeFileSync(join(d, 'tpl.yml'), 'glob: {{scope:a}}\n');
    return {
      scopes: join(d, 'scopes.yaml'),
      template: join(d, 'tpl.yml'),
      out: join(d, 'lefthook.yml'),
    };
  };
  it('--check fails when the output is missing, --write fixes it, --check then passes', async () => {
    const p = setup();
    const opts = { scopesFile: p.scopes, templateFile: p.template, outFile: p.out };
    expect(await main(['--check'], opts)).toBe(1);
    expect(await main(['--write'], opts)).toBe(0);
    expect(readFileSync(p.out, 'utf8')).toContain("glob: 'x/**'");
    expect(await main(['--check'], opts)).toBe(0);
  });
  it('--check names the regenerate command', async () => {
    const p = setup();
    const err: string[] = [];
    const orig = console.error;
    console.error = (m: string) => err.push(m);
    await main(['--check'], { scopesFile: p.scopes, templateFile: p.template, outFile: p.out });
    console.error = orig;
    expect(err.join('\n')).toContain('pnpm gate lefthook --write');
  });
  it('requires a mode', async () => {
    expect(await main([], setup() as never)).toBe(2);
  });
});
