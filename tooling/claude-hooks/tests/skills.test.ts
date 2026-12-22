import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const repo = resolve(import.meta.dirname, '../../..');
const SKILLS = [
  'visual-qa',
  'ui-copy',
  'design-mockups',
  'watch-ci',
  'contract-change',
  'db-migration',
];
const SECTIONS = ['## When to use', '## Steps', '## Output', '## Never'];
/** Paths a skill may name before the feature that creates them has merged. */
const FUTURE = [
  /^supabase\//,
  /^apps\/desktop/,
  /^packages\/ui/,
  /^packages\/contracts/,
  /^specs\/(\d{3}|NNN)-/,
  /^apps\/client\/tests\/ui\/.+\.spec\.ts$/,
];

const read = (skill: string) =>
  readFileSync(resolve(repo, `.claude/skills/${skill}/SKILL.md`), 'utf8');
const frontMatter = (text: string) => {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  return m ? (parse(m[1] as string) as Record<string, unknown>) : null;
};
const gateCommands = readFileSync(resolve(repo, 'tooling/src/gate.ts'), 'utf8');

describe.each(SKILLS)('skill %s', (skill) => {
  const text = read(skill);

  it('has front matter with name equal to the folder and a description (Skill.name, Skill.description)', () => {
    const fm = frontMatter(text);
    expect(fm).not.toBeNull();
    expect(fm?.['name']).toBe(skill);
    const desc = String(fm?.['description'] ?? '');
    expect(desc.length).toBeGreaterThan(40);
    expect(desc).toMatch(/\b(use|when)\b/i);
  });

  it('has the required sections', () => {
    for (const s of SECTIONS) expect(text, s).toContain(s);
  });

  it('only names pnpm gate commands that exist', () => {
    for (const m of text.matchAll(/pnpm gate ([a-z][a-z-]*)/g)) {
      expect(gateCommands, `pnpm gate ${m[1]}`).toMatch(new RegExp(`['"]?${m[1]}['"]?:`));
    }
  });

  it('only names repo paths that exist or are created by a later feature', () => {
    for (const m of text.matchAll(
      /`((?:apps|packages|tooling|specs|supabase|\.claude|\.specify)\/[^`\s*<>]+)`/g,
    )) {
      const p = (m[1] as string).replace(/[.,;:]$/, '');
      if (FUTURE.some((f) => f.test(p))) continue;
      expect(existsSync(resolve(repo, p)), p).toBe(true);
    }
  });

  it('never tells agents to bypass a gate', () => {
    expect(text).toMatch(/--no-verify/);
    for (const line of text.split('\n').filter((l) => l.includes('gh pr merge'))) {
      expect(line, 'gh pr merge may only appear in a Never rule').toMatch(/Never/);
    }
  });
});

describe('skill folder', () => {
  it('has exactly the six project skills next to the Spec Kit ones', () => {
    const dirs = readdirSync(resolve(repo, '.claude/skills')).filter(
      (d) => !d.startsWith('speckit-'),
    );
    expect(dirs.sort()).toEqual([...SKILLS].sort());
  });
});

describe('skill rules', () => {
  it('visual-qa follows the project guardrails', () => {
    const t = read('visual-qa');
    for (const needle of [
      'Snug',
      'axe',
      'light',
      'dark',
      'e-ink',
      'pnpm gate qa-report --write',
      'tooling/snug/baseline.yaml',
      'overflow: hidden',
      'regression test',
      'accessibility snapshot',
      'stop and ask Chris',
      'could not verify',
      'pnpm record:ui',
    ]) {
      expect(t, needle).toContain(needle);
    }
  });
  it('visual-qa publishes recordings as an artifact', () => {
    const t = read('visual-qa');
    for (const needle of ['publish_files', 'gh api repos/', 'pnpm record:link', 'draft'])
      expect(t, needle).toContain(needle);
    expect(t).not.toMatch(/Chris uploads/);
    expect(t).not.toMatch(/gh pr comment <|gh pr comment --attach/);
  });
  it('ui-copy holds every rule the gate checks, and the settings it uses (spec 115)', () => {
    const t = read('ui-copy');
    const code = readFileSync(resolve(repo, 'tooling/src/ui-copy/rules.ts'), 'utf8');
    const names = [...code.matchAll(/\badd\(\s*'([a-z]+)'/g)].map((m) => m[1] as string);
    expect(new Set(names).size).toBe(8);
    for (const n of names) expect(t, n).toContain(`\`${n}\``);
    const { maxWords } = parse(readFileSync(resolve(repo, 'tooling/ui-copy.yaml'), 'utf8')) as {
      maxWords: number;
    };
    expect(t).toContain(`${maxWords} words`);
    for (const standard of code.matchAll(/start: '([^']+)'/g))
      expect(t).toContain((standard[1] as string).trim());
    expect(t).toMatch(/only Chris/i);
  });
  it('every other instruction points to the ui-copy skill instead of repeating it (spec 115)', () => {
    for (const p of [
      'CLAUDE.md',
      '.specify/memory/constitution.md',
      '.claude/skills/visual-qa/SKILL.md',
      '.claude/skills/design-mockups/SKILL.md',
    ])
      expect(readFileSync(resolve(repo, p), 'utf8'), p).toMatch(/`ui-copy` skill/);
  });
  it('watch-ci forbids skipping tests and merging', () => {
    const t = read('watch-ci');
    expect(t).toMatch(/never skip/i);
    expect(t).toMatch(/Chris merges/);
    expect(t).toMatch(/gh api/);
  });
  it('contract-change gives the in-pull-request steps (spec 021)', () => {
    const t = read('contract-change');
    for (const needle of [
      'packages/contracts',
      'pnpm gate contracts --write',
      'x-version',
      'packages/contracts/VERSION',
      'fixtures',
      'db-migration',
      'pull request description',
    ])
      expect(t, needle).toContain(needle);
    expect(t).toMatch(/never edit generated/i);
    expect(t).not.toMatch(/coordinator/i);
    expect(t).not.toMatch(/contract-change feature|contract feature/i);
  });
  it('db-migration does not route contract migrations through a separate request', () => {
    const t = read('db-migration');
    expect(t).not.toMatch(/goes through the contract-change skill first/);
    expect(t).not.toMatch(/If it is not there, use the contract-change skill/);
    expect(t).toContain('migration-tests');
  });
  it('db-migration forbids hosted projects', () => {
    const t = read('db-migration');
    expect(t).toMatch(/never apply/i);
    expect(t).toMatch(/hosted/);
    expect(t).toMatch(/row-level security|RLS/);
  });
  it('design-mockups waits for approval before UI code', () => {
    const t = read('design-mockups');
    expect(t).toMatch(/approv/i);
    expect(t).toContain('design/README.md');
    expect(t).toContain('pnpm gate spec-check');
  });
});
