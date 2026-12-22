import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { handle as stop } from '../src/stop-ui-copy.js';
import { handle as remind } from '../src/ui-copy-reminder.js';

const PAGE = 'apps/client/src/A.tsx';
let root: string;
let warnings: string[];
const git = (...a: string[]) => execFileSync('git', a, { cwd: root, encoding: 'utf8' });
const write = (p: string, c: string) => {
  mkdirSync(join(root, p, '..'), { recursive: true });
  writeFileSync(join(root, p), c);
};
const page = (text: string, code = '') =>
  write(PAGE, `${code}export const A = () => <p>${text}</p>;`);
const deps = () => ({ root, warn: (s: string) => warnings.push(s) });
const edited = (file_path: string) => remind({ tool_input: { file_path } }, { root });

beforeEach(() => {
  warnings = [];
  root = mkdtempSync(join(tmpdir(), 'uch-'));
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@example.com');
  git('config', 'user.name', 't');
  write('.specify/feature.json', JSON.stringify({ feature_directory: 'specs/009-x' }));
  page('Choose a sender');
  git('add', '.');
  git('commit', '-qm', 'init');
  git('checkout', '-q', '-b', 'feature');
});

describe('ui-copy-reminder', () => {
  it('points to the skill when text changed, and names broken rules', () => {
    page('Choose who to add');
    expect(edited(join(root, PAGE))).toMatch(/ui-copy skill/);
    expect(edited(PAGE)).not.toMatch(/break a rule/);
    page('Please choose who to add');
    expect(edited(join(root, PAGE))).toMatch(/break a rule.*\[word\]/);
  });
  it('says nothing for code changes, other files or a missing path', () => {
    page('Choose a sender', 'const a = 1;\n');
    expect(edited(join(root, PAGE))).toBeUndefined();
    expect(edited(join(root, 'README.md'))).toBeUndefined();
    expect(remind({}, { root })).toBeUndefined();
  });
});

describe('stop-ui-copy', () => {
  it('allows finishing when no text changed', () => {
    expect(stop({}, deps())).toBeUndefined();
  });
  it('blocks once while the review is missing, then only warns', () => {
    page('Choose who to add');
    const out = JSON.parse(stop({}, deps()) as string);
    expect(out.decision).toBe('block');
    expect(out.reason).toMatch(/ui-copy skill/);
    expect(stop({ stop_hook_active: true }, deps())).toBeUndefined();
    expect(warnings[0]).toMatch(/no copy review/);
  });
});
