import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  findEnvExamples,
  loadRequiredEnv,
  parseEnvExample,
  validateEnvExamples,
  validateRequiredEnv,
  type RequiredVar,
} from '../../src/deploy/required-env.js';

const base: RequiredVar = {
  name: 'DATABASE_URL',
  kind: 'secret',
  consumers: ['workers'],
  store: 'render-group',
  environments: ['dev', 'prod'],
  phase: 1,
  example_in: ['services/.env.example'],
  where: 'Render environment group',
  failure_if_missing: 'Workers cannot connect.',
};

function repo(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'renv-'));
  for (const [path, text] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(join(full, '..'), { recursive: true });
    writeFileSync(full, text);
  }
  return root;
}

describe('parseEnvExample', () => {
  it('lists names and flags values', () => {
    const r = parseEnvExample('# c\nA=\nexport B=\nC=oops\n\nnot a var\n');
    expect(r.names).toEqual(['A', 'B', 'C']);
    expect(r.withValues).toEqual(['C']);
  });
});

describe('loadRequiredEnv', () => {
  it('loads the list', () => {
    const root = repo({ 'deploy/required-env.yaml': 'variables:\n  - name: A\n' });
    expect(loadRequiredEnv(root)).toEqual([{ name: 'A' }]);
  });
  it('fails when the file or the list is missing', () => {
    expect(() => loadRequiredEnv(repo({}))).toThrow(/missing/);
    expect(() => loadRequiredEnv(repo({ 'deploy/required-env.yaml': 'x: 1\n' }))).toThrow(
      /variables/,
    );
    expect(() => loadRequiredEnv(repo({ 'deploy/required-env.yaml': '' }))).toThrow(/variables/);
  });
});

describe('validateRequiredEnv', () => {
  it('passes a valid entry', () => {
    const root = repo({ 'services/.env.example': 'DATABASE_URL=\n' });
    expect(validateRequiredEnv([base], root)).toEqual([]);
  });
  it('reports every kind of problem', () => {
    const root = repo({ 'services/.env.example': 'OTHER=\n' });
    const bad: RequiredVar = {
      ...base,
      name: 'bad-name',
      kind: 'password',
      store: 'email',
      consumers: ['fax'],
      environments: ['dev', 'dev', 'staging'],
      phase: 9,
      example_in: ['services/.env.example', 'nope/.env.example'],
    };
    const problems = validateRequiredEnv([bad], root).join('\n');
    expect(problems).toMatch(/UPPER_SNAKE_CASE/);
    expect(problems).toMatch(/kind "password"/);
    expect(problems).toMatch(/store "email"/);
    expect(problems).toMatch(/consumer "fax"/);
    expect(problems).toMatch(/listed twice for dev/);
    expect(problems).toMatch(/environment "staging"/);
    expect(problems).toMatch(/phase must be/);
    expect(problems).toMatch(/missing from services\/\.env\.example/);
    expect(problems).toMatch(/nope\/\.env\.example does not exist/);
  });
  it('rejects a phase that is not an integer', () => {
    expect(validateRequiredEnv([{ ...base, phase: 1.5, example_in: [] }], repo({})).join()).toMatch(
      /phase/,
    );
  });
  it('reads each example file once', () => {
    const root = repo({ 'services/.env.example': 'DATABASE_URL=\nSECOND=\n' });
    const second = { ...base, name: 'SECOND' };
    expect(validateRequiredEnv([base, second], root)).toEqual([]);
  });
});

describe('findEnvExamples and validateEnvExamples', () => {
  it('finds examples outside ignored folders', () => {
    const root = repo({
      'services/.env.example': 'DATABASE_URL=\n',
      'node_modules/x/.env.example': 'A=\n',
      'deploy/env/client.env.example': 'X=\n',
      'services/README.md': 'not an env file',
    });
    expect(findEnvExamples(root)).toEqual([
      'deploy/env/client.env.example',
      'services/.env.example',
    ]);
  });
  it('flags values, unknown names and names owned by another file', () => {
    const root = repo({
      'services/.env.example': 'DATABASE_URL=secret\nUNKNOWN=\n',
      'deploy/env/client.env.example': 'DATABASE_URL=\n',
    });
    const problems = validateEnvExamples([base], root).join('\n');
    expect(problems).toMatch(/DATABASE_URL has a value/);
    expect(problems).toMatch(/UNKNOWN is not in deploy\/required-env\.yaml/);
    expect(problems).toMatch(
      /deploy\/env\/client\.env\.example: DATABASE_URL is not marked example_in/,
    );
  });
  it('passes clean files', () => {
    const root = repo({ 'services/.env.example': 'DATABASE_URL=\n' });
    expect(validateEnvExamples([base], root)).toEqual([]);
  });
});
