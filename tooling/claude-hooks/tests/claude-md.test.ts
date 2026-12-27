import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const repo = resolve(import.meta.dirname, '../../..');
const md = readFileSync(resolve(repo, 'CLAUDE.md'), 'utf8');
const gate = readFileSync(resolve(repo, 'tooling/src/gate.ts'), 'utf8');
const mapping = JSON.parse(
  readFileSync(resolve(repo, 'tooling/claude-hooks/mapping.json'), 'utf8'),
) as {
  hook: string;
}[];

describe('CLAUDE.md', () => {
  it('is the only agent instruction file', () => {
    expect(existsSync(resolve(repo, 'AGENTS.md'))).toBe(false);
  });

  it('has every section a thread needs', () => {
    for (const h of [
      '## Start here',
      '## Workflow',
      '## Spec Kit',
      '## Commands',
      '## Gates (Lefthook)',
      '## Rules no git hook can enforce',
      '## Visual QA',
      '## Interface text',
      '## Recordings',
      '## Skills',
      '## Claude Code hooks',
      '## Supabase MCP',
      '## Deferred setup',
    ]) {
      expect(md, h).toContain(h);
    }
  });

  it('tells a thread what to run first', () => {
    const start = md.slice(md.indexOf('## Start here'), md.indexOf('## Workflow'));
    expect(start).toContain('pnpm gate feature-context');
    expect(start).toContain('.specify/memory/constitution.md');
    expect(start).toContain('PW_CHROMIUM_PATH=/opt/pw-browsers/chromium');
  });

  it('names every project skill', () => {
    for (const s of [
      'visual-qa',
      'ui-copy',
      'design-mockups',
      'watch-ci',
      'contract-change',
      'db-migration',
    ]) {
      expect(md, s).toContain(`\`${s}\``);
    }
  });

  it('names every gate command that exists, and only those', () => {
    const real = [...gate.matchAll(/^\s+'?([a-z-]+)'?: lazy/gm)].map((m) => m[1] as string);
    expect(real.length).toBeGreaterThan(5);
    for (const g of real.filter((g) => g !== 'run' && g !== 'packages')) {
      expect(md.includes(`\`${g}\``) || md.includes(`pnpm gate ${g}`), `gate ${g}`).toBe(true);
    }
    for (const m of md.matchAll(/pnpm gate ([a-z][a-z-]*)/g)) {
      expect(real, `pnpm gate ${m[1]}`).toContain(m[1]);
    }
  });

  it('lets a feature change the contract in its own pull request (spec 021)', () => {
    expect(md).not.toMatch(/Other features use the `contract-change` skill/);
    expect(md).not.toMatch(/contract-change feature/);
    expect(md).not.toMatch(
      /data contract, migrations or another feature's files, ask the coordinator/,
    );
    const contract = md.slice(md.indexOf('## Contract'), md.indexOf('## Skills'));
    expect(contract).toMatch(/own pull request/);
  });

  it('lists the never-do rules', () => {
    for (const r of [
      '--no-verify',
      'gh pr merge',
      'force-push',
      'tooling/snug/baseline.yaml',
      'overflow: hidden',
      'coverage floor',
    ]) {
      expect(md, r).toContain(r);
    }
  });

  it('describes the artifact route for recordings', () => {
    const rec = md.slice(md.indexOf('## Recordings'), md.indexOf('## Skills'));
    for (const needle of [
      'pnpm record:ui',
      'publish_files',
      'gh api repos/',
      'pnpm record:link',
      'keep the pull request in draft',
    ])
      expect(rec, needle).toContain(needle);
    expect(rec).not.toMatch(/Chris uploads/);
    expect(rec).not.toMatch(/Run `gh pr comment/);
  });

  it.each([
    ['CLAUDE.md', 'CLAUDE.md'],
    ['constitution', '.specify/memory/constitution.md'],
    ['visual-qa skill', '.claude/skills/visual-qa/SKILL.md'],
    ['printed steps', 'tooling/src/recording-steps.ts'],
  ])('%s states the same recording rule (spec 129)', (_name, file) => {
    const text = readFileSync(resolve(repo, file), 'utf8');
    expect(text).toMatch(/directly modifies scrolling or animation/);
    expect(text).toMatch(/changed flows/);
    expect(text).toMatch(/\bonce\b|one recording/);
    expect(text).toMatch(/no screen change|changes no screen/i);
  });

  it('says project threads do not run hooks and points at the mapping', () => {
    const hooks = md.slice(md.indexOf('## Claude Code hooks'), md.indexOf('## Supabase MCP'));
    expect(hooks).toMatch(/project threads do not run/i);
    expect(hooks).toContain('tooling/claude-hooks/mapping.md');
    for (const m of mapping) expect(hooks, m.hook).toContain(m.hook);
  });
});
