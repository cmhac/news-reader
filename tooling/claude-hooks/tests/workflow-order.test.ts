import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Spec 042: converge and final bookkeeping happen before the push that CI checks.
const repo = resolve(import.meta.dirname, '../../..');
const read = (path: string) => readFileSync(resolve(repo, path), 'utf8');

const constitution = read('.specify/memory/constitution.md');
const claudeMd = read('CLAUDE.md');
const watchCi = read('.claude/skills/watch-ci/SKILL.md');
const lefthook = read('tooling/lefthook.template.yml');

const section = (text: string, start: string, end: string) => {
  const from = text.indexOf(start);
  expect(from, start).toBeGreaterThanOrEqual(0);
  const to = text.indexOf(end, from + start.length);
  return text.slice(from, to === -1 ? undefined : to);
};

const workflows = {
  constitution: section(constitution, '## Development Workflow', '## Governance'),
  'CLAUDE.md': section(claudeMd, '## Workflow', '## Spec Kit'),
};

/** Wording that tells an agent to converge after CI passes. */
const CONVERGE_AFTER_CI = [
  /CI until green, then runs? converge/i,
  /watch(es)? CI[^.\n]*then[^.\n]*converge/i,
  /after CI is green[^.\n]*converge|converge[^.\n]*after CI is green/i,
  /CI summary[^.\n]*passes[^.\n]*then[^.\n]*converge/i,
];

/** The numbered steps of a workflow section, in order. */
const steps = (text: string) => text.split('\n').filter((l) => /^\d+\. /.test(l));
const firstStep = (text: string, pattern: RegExp) => steps(text).findIndex((l) => pattern.test(l));

describe('converge before push (spec 042)', () => {
  it.each([
    ['constitution', constitution],
    ['CLAUDE.md', claudeMd],
    ['watch-ci skill', watchCi],
  ])('%s never says to converge after CI passes', (_name, text) => {
    for (const p of CONVERGE_AFTER_CI) expect(text).not.toMatch(p);
  });

  it.each(Object.entries(workflows))(
    '%s workflow converges before the push that CI checks',
    (_name, text) => {
      const converge = firstStep(text, /converge/i);
      const push = firstStep(text, /^\d+\. (The thread )?push/i);
      expect(converge, 'a step mentions converge').toBeGreaterThanOrEqual(0);
      expect(push, 'a step mentions the push').toBeGreaterThanOrEqual(0);
      expect(converge).toBeLessThan(push);
    },
  );

  it.each(Object.entries(workflows))('%s workflow defines the final bookkeeping', (_name, text) => {
    expect(text).toMatch(/bookkeeping/i);
    expect(text).toMatch(/tasks\.md/);
    expect(text).toMatch(/README/);
    expect(text).toMatch(/visual QA/i);
    expect(text).toMatch(/recording/i);
  });

  it.each(Object.entries(workflows))('%s workflow keeps the spec-approval push', (_name, text) => {
    expect(text).toMatch(/draft pull request with only `?spec\.md/);
  });

  it.each([
    ['CLAUDE.md', claudeMd],
    ['watch-ci skill', watchCi],
  ])('%s forbids bookkeeping-only pushes and says what to do instead', (_name, text) => {
    expect(text).toMatch(/bookkeeping-only (push|commit)/i);
    expect(text).toMatch(/next real fix/i);
  });

  it('watch-ci says convergence is done before the push it watches', () => {
    expect(watchCi).toMatch(/before (you|the) push/i);
    expect(watchCi).toMatch(/speckit-converge/);
  });

  it('the post-push reminder does not ask for convergence', () => {
    const msg = lefthook.slice(lefthook.indexOf('- name: watch the pull request'));
    expect(msg).toMatch(/Pushed\./);
    expect(msg).not.toMatch(/converge/i);
  });
});

describe('quick pre-push, full CI (spec 065)', () => {
  it('CLAUDE.md and the constitution say the heavy frontend suites run in CI, not in pre-push', () => {
    expect(claudeMd).toMatch(/Pre-push\*\*[^\n]*spec 065/);
    expect(claudeMd).toMatch(/ci-only:/);
    expect(constitution).toMatch(/run in CI, not in the hooks/);
  });
  it('the template keeps Snug and Playwright out of pre-push', () => {
    const prePush = section(lefthook, '\npre-push:', '\n# Jobs only CI runs');
    expect(prePush).not.toMatch(/snug|e2e|qa-report|recording-check/);
    expect(section(lefthook, '\nci-only:', '\n#END')).toMatch(/snug/);
  });
  it('the watch-ci skill and visual-qa skill describe the new timing', () => {
    expect(watchCi).toMatch(/pre-push hook is only quick guards/);
    expect(read('.claude/skills/visual-qa/SKILL.md')).toMatch(/no longer runs steps 4 and 5/);
  });
});
