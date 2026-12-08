import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  main,
  scanFiles,
  scanText,
  secretNamesOf,
  trackedFiles,
} from '../../src/deploy/secrets-scan.js';

// Fixtures are assembled from fragments so no credential-shaped string is committed.
const a = (n: number, c = 'a') => c.repeat(n);
const SHAPES: Record<string, string> = {
  'private-key-block': ['-----BEGIN ', 'RSA PRIVATE KEY', '-----'].join(''),
  'github-token': `token ${'ghp'}_${a(36)}`,
  'supabase-token': `x ${'sbp'}_${a(40, 'b')}`,
  'render-token': `${'rnd'}_${a(24)}`,
  'resend-key': `${'re'}_${a(24)}`,
  'google-oauth-secret': `${'GOCSPX'}-${a(24)}`,
  'aws-key-id': `${'AKIA'}${a(16, 'A')}`,
  jwt: `${'eyJ'}${a(12)}.${'eyJ'}${a(12)}.${a(12)}`,
  'render-deploy-hook': `https://api.render.com/deploy/srv-${a(8)}?key=${a(10)}`,
  'connection-string-credentials': `${'postgres'}://user:${a(8)}@host:5432/db`,
};

describe('scanText', () => {
  it.each(Object.entries(SHAPES))('flags %s without printing it', (rule, line) => {
    const found = scanText('f.txt', `ok\n${line}\n`, []);
    expect(found).toEqual([{ file: 'f.txt', line: 2, rule }]);
    expect(JSON.stringify(found)).not.toContain(line);
  });

  it('does not flag placeholders or names', () => {
    const text = [
      'postgres://user:[YOUR-PASSWORD]@host/db',
      'postgres://user:${DB_PASSWORD}@host/db',
      'SUPABASE_SECRET_KEY=',
      'SUPABASE_SECRET_KEY: ${{ secrets.SUPABASE_SECRET_KEY }}',
      'SUPABASE_SECRET_KEY=<set in Render>',
      'SUPABASE_SECRET_KEY: env(SUPABASE_SECRET_KEY)',
      'the word re_search is fine',
    ].join('\n');
    expect(scanText('f', text, ['SUPABASE_SECRET_KEY'])).toEqual([]);
  });

  it('flags a value for a listed secret name, in env and yaml forms', () => {
    const names = ['SUPABASE_SECRET_KEY'];
    expect(scanText('f', 'SUPABASE_SECRET_KEY=abc', names)).toHaveLength(1);
    expect(scanText('f', 'export SUPABASE_SECRET_KEY="abc"', names)).toHaveLength(1);
    expect(scanText('f', 'SUPABASE_SECRET_KEY: abc', names)).toHaveLength(1);
    expect(scanText('f', '- key: SUPABASE_SECRET_KEY\n  value: abc', names)).toEqual([
      { file: 'f', line: 1, rule: 'secret-value' },
    ]);
  });

  it('accepts sync: false and an empty or placeholder yaml value', () => {
    const names = ['SUPABASE_SECRET_KEY'];
    expect(scanText('f', '- key: SUPABASE_SECRET_KEY\n  sync: false', names)).toEqual([]);
    expect(scanText('f', '- key: SUPABASE_SECRET_KEY\n  value: ${X}', names)).toEqual([]);
    expect(scanText('f', '- key: SUPABASE_SECRET_KEY', names)).toEqual([]);
  });

  it('checks shapes only when no names are known', () => {
    expect(scanText('f', 'SUPABASE_SECRET_KEY=abc', [])).toEqual([]);
  });
});

function gitRepo(files: Record<string, string | Buffer>): string {
  const root = mkdtempSync(join(tmpdir(), 'sec-'));
  execFileSync('git', ['init', '-q'], { cwd: root });
  for (const [path, body] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(join(full, '..'), { recursive: true });
    writeFileSync(full, body);
  }
  return root;
}

describe('scanFiles', () => {
  it('skips missing, oversized and binary files', () => {
    const root = gitRepo({
      'bin.dat': Buffer.from([0, 1, 2]),
      'big.txt': 'x'.repeat(1_000_001),
      'bad.txt': SHAPES['github-token'] as string,
    });
    const found = scanFiles(root, ['gone.txt', 'bin.dat', 'big.txt', 'bad.txt'], []);
    expect(found.map((f) => f.file)).toEqual(['bad.txt']);
  });
});

describe('trackedFiles and secretNamesOf', () => {
  it('lists tracked files', () => {
    const root = gitRepo({ 'a.txt': 'a' });
    execFileSync('git', ['add', 'a.txt'], { cwd: root });
    expect(trackedFiles(root)).toEqual(['a.txt']);
  });
  it('returns secret names only, and none without the list', () => {
    expect(secretNamesOf(gitRepo({}))).toEqual([]);
    const root = gitRepo({
      'deploy/required-env.yaml':
        'variables:\n  - {name: S, kind: secret}\n  - {name: C, kind: config}\n',
    });
    expect(secretNamesOf(root)).toEqual(['S']);
  });
});

describe('main', () => {
  afterEach(() => vi.restoreAllMocks());
  const token = SHAPES['github-token'] as string;

  it('passes a clean --paths run', async () => {
    const root = gitRepo({ 'ok.txt': 'nothing here' });
    expect(await main(['--paths', 'ok.txt'], root)).toBe(0);
  });
  it('fails --all with the file and line but never the value', async () => {
    const root = gitRepo({ 'bad.txt': `\n${token}\n` });
    execFileSync('git', ['add', '.'], { cwd: root });
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await main(['--all'], root)).toBe(1);
    const out = String(err.mock.calls[0]?.[0]);
    expect(out).toMatch(/bad\.txt:2 {2}github-token/);
    expect(out).toMatch(/ask Chris/);
    expect(out).not.toContain(token);
  });
  it('scans only staged files by default', async () => {
    const root = gitRepo({ 'bad.txt': token, 'staged.txt': 'fine' });
    execFileSync('git', ['add', 'staged.txt'], { cwd: root });
    expect(await main([], root)).toBe(0);
    execFileSync('git', ['add', 'bad.txt'], { cwd: root });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await main([], root)).toBe(1);
  });
});
