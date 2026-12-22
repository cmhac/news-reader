import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import picomatch from 'picomatch';
import { loadScopes, SCOPES_FILE } from '../src/scopes.js';
import { kindOf, loadSettings, main, reviewFailure } from '../src/ui-copy.js';
import type { Review } from '../src/ui-copy/review.js';

const PAGE = 'apps/client/src/pages/A.tsx';
const REVIEW = 'specs/009-x/ui-copy/review.json';
let root: string;
let err: string;
let log: string;
const git = (...a: string[]) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).trim();
const write = (p: string, c: string) => {
  mkdirSync(join(root, p, '..'), { recursive: true });
  writeFileSync(join(root, p), c);
};
const page = (...lines: string[]) =>
  write(PAGE, `export const A = () => <>${lines.map((l) => `\n<p>${l}</p>`).join('')}</>;\n`);
const commit = () => {
  git('add', '.');
  git('commit', '-qm', 'x');
};
const run = (...args: string[]) => {
  err = '';
  log = '';
  return main(args, root);
};
const answer = (change: (r: Review) => void = () => undefined) => {
  const r = JSON.parse(readFileSync(join(root, REVIEW), 'utf8')) as Review;
  r.notes = ['Checked against the app'];
  for (const e of r.entries) e.decision ||= 'reword';
  change(r);
  write(REVIEW, JSON.stringify(r));
};

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation((m: string) => void (err += `${m}\n`));
  vi.spyOn(console, 'log').mockImplementation((m: string) => void (log += `${m}\n`));
  vi.stubEnv('NR_PR_DRAFT', '');
  root = mkdtempSync(join(tmpdir(), 'uic-'));
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@example.com');
  git('config', 'user.name', 't');
  write('.specify/feature.json', JSON.stringify({ feature_directory: 'specs/009-x' }));
  page('Could not do that thing.', 'Choose a sender');
  commit();
  git('checkout', '-q', '-b', 'feature');
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  rmSync(root, { recursive: true, force: true });
});

describe('ui-copy --rules', () => {
  it('passes when no text changed, whatever main already says', async () => {
    write('services/x.py', 'A = 1');
    expect(await run('--rules')).toBe(0);
    write(PAGE, `const other = 1;\n${readFileSync(join(root, PAGE), 'utf8')}`);
    expect(await run('--rules')).toBe(0);
  });
  it('names the line, the rule and the skill, and warns against loosening the check', async () => {
    page('Could not do that thing.', 'Please choose a sender');
    expect(await run('--rules')).toBe(1);
    expect(err).toContain(`${PAGE}:3 [word] "Please choose a sender"`);
    expect(err).not.toContain('Could not do that');
    expect(err).toContain('.claude/skills/ui-copy/SKILL.md');
    expect(err).toContain('only Chris can approve');
  });
  it('checks what is staged, not what is on disk', async () => {
    page('Oops, no');
    git('add', '.');
    page('Fine');
    expect(await run('--rules', '--staged')).toBe(1);
    expect(await run('--rules')).toBe(0);
    git('add', '.');
    page('Oops, no');
    expect(await run('--rules', '--staged')).toBe(0);
  });
  it('accepts an exception with a reason', async () => {
    page('Choose a sender', 'A; B newsletter');
    expect(await run('--rules')).toBe(1);
    await run('--write');
    answer((r) => {
      for (const e of r.entries) if (e.text) e.exceptions = { semicolon: 'the newsletter’s name' };
    });
    expect(await run('--rules')).toBe(0);
  });
  it('leaves out the rules a file is exempt from', async () => {
    write(
      'apps/client/src/pages/Privacy.tsx',
      'export const P = () => <p>It is not sold; ever.</p>;',
    );
    expect(await run('--rules')).toBe(0);
    write(
      'apps/client/src/pages/Privacy.tsx',
      'export const P = () => <p>Oops, it is not sold.</p>;',
    );
    expect(await run('--rules')).toBe(1);
    expect(err).not.toContain('[contraction]');
  });
  it('works before there is a feature folder', async () => {
    rmSync(join(root, '.specify'), { recursive: true });
    page('Oops, no');
    expect(await run('--rules')).toBe(1);
  });
  it('shortens a very long list', async () => {
    page(
      ...Array.from(
        { length: 45 },
        (_, i) => `Oops ${'abcdefghi'[i % 9]}${'jklmn'[i % 5]}${i} more`,
      ),
    );
    expect(await run('--rules')).toBe(1);
    expect(err).toContain('and 5 more');
  });
  it('does not report main’s own text while main is merged in', async () => {
    git('checkout', '-q', 'main');
    write('apps/client/src/pages/B.tsx', 'export const B = () => <p>Oops from main</p>;');
    commit();
    git('checkout', '-q', 'feature');
    page('Choose a sender');
    commit();
    git('merge', '-q', '--no-commit', '--no-ff', 'main');
    expect(await run('--rules', '--staged')).toBe(0);
    git('merge', '--abort');
    git('checkout', '-q', '-b', 'other', 'main');
    write('apps/client/src/pages/C.tsx', 'export const C = () => <p>Oops from other</p>;');
    commit();
    git('checkout', '-q', 'feature');
    git('merge', '-q', '--no-commit', '--no-ff', 'other');
    expect(await run('--rules', '--staged')).toBe(1);
  });
});

describe('ui-copy --review', () => {
  it('asks for nothing when no text changed', async () => {
    write('README.md', 'hello');
    commit();
    expect(await run('--review', '--head')).toBe(0);
  });
  it('needs a finished review, and a new one only when text changes again', async () => {
    page('Choose who to add');
    commit();
    expect(await run('--review', '--head')).toBe(1);
    expect(err).toContain('there is no copy review');
    expect(await run('--write')).toBe(0);
    expect(log).toContain('Still open');
    expect(await run('--review')).toBe(1);
    answer();
    await run('--write');
    expect(log).toContain('Nothing is open');
    expect(readFileSync(join(root, REVIEW.replace('json', 'md')), 'utf8')).toContain(
      'Choose who to add',
    );
    expect(await run('--review')).toBe(0);
    expect(await run('--review', '--head')).toBe(1);
    commit();
    expect(await run('--review', '--head')).toBe(0);
    write(PAGE, `const a = 1;\n\n${readFileSync(join(root, PAGE), 'utf8')}`);
    expect(await run('--review')).toBe(0);
    page('Choose someone');
    expect(await run('--review')).toBe(1);
    expect(err).toContain('out of date');
  });
  it('covers text in a deleted file', async () => {
    rmSync(join(root, PAGE));
    await run('--write');
    expect(await run('--review')).toBe(1);
    answer();
    expect(await run('--review')).toBe(0);
  });
  it('only warns on a draft', async () => {
    page('Choose who to add');
    vi.stubEnv('NR_PR_DRAFT', 'true');
    expect(await run('--review')).toBe(0);
    expect(err).toContain('WARNING only');
  });
});

it('ui-copy explains its usage', async () => {
  expect(await run()).toBe(2);
  expect(err).toContain('Usage');
  expect(reviewFailure(['x'])).toContain('pnpm gate ui-copy --write');
});

describe('tooling/ui-copy.yaml', () => {
  const settings = loadSettings();
  it('sorts files into kinds and leaves out tests and sample data', () => {
    expect(kindOf('apps/client/src/pages/Feed.tsx', settings)).toBe('tsx');
    expect(kindOf('supabase/templates/a.html', settings)).toBe('html');
    expect(kindOf('apps/client/src/pages/Feed.test.tsx', settings)).toBeNull();
    expect(kindOf('README.md', settings)).toBeNull();
  });
  it('only watches files that switch on the copy scope', () => {
    const inScope = picomatch(loadScopes(SCOPES_FILE).scopes['copy']!.paths, { dot: true });
    const repo = join(import.meta.dirname, '../..');
    const files = execFileSync('git', ['ls-files'], { cwd: repo, encoding: 'utf8' }).split('\n');
    const watched = files.filter((f) => kindOf(f, settings));
    expect(watched.length).toBeGreaterThan(100);
    expect(watched.filter((f) => !inScope(f))).toEqual([]);
    for (const w of settings.watch)
      for (const p of w.paths)
        expect(
          files.some((f) => picomatch(p)(f)),
          p,
        ).toBe(true);
  });
});
