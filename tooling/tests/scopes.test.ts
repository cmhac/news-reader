import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadScopes, parseScopes, scopesFor, SCOPES_FILE } from '../src/scopes.js';

const cfg = parseScopes(`
scopes:
  frontend: { paths: ["apps/client/**"] }
  workers: { paths: ["services/**"] }
  contracts: { paths: ["packages/contracts/**"], also: [frontend, workers] }
  tooling: { paths: ["tooling/**"], all: true }
`);

describe('scopesFor', () => {
  it('selects only the scope a file belongs to', () => {
    expect(scopesFor(['apps/client/src/App.tsx'], cfg)).toEqual(['frontend']);
  });
  it('selects several scopes for several files', () => {
    expect(scopesFor(['apps/client/a.ts', 'services/x/y.py'], cfg)).toEqual([
      'frontend',
      'workers',
    ]);
  });
  it('expands also', () => {
    expect(scopesFor(['packages/contracts/a.json'], cfg)).toEqual([
      'contracts',
      'frontend',
      'workers',
    ]);
  });
  it('selects everything for an all scope', () => {
    expect(scopesFor(['tooling/x.ts'], cfg)).toEqual([
      'contracts',
      'frontend',
      'tooling',
      'workers',
    ]);
  });
  it('returns nothing when no scope matches', () => {
    expect(scopesFor(['README.md'], cfg)).toEqual([]);
  });
});

describe('parseScopes', () => {
  it('rejects an unknown also target', () => {
    expect(() => parseScopes('scopes: { a: { paths: ["x/**"], also: [nope] } }')).toThrow(/nope/);
  });
  it('rejects a scope without paths', () => {
    expect(() => parseScopes('scopes: { a: {} }')).toThrow(/paths/);
  });
  it('rejects a file with no scopes key', () => {
    expect(() => parseScopes('foo: 1')).toThrow(/scopes/);
  });
});

describe('the real scopes.yaml', () => {
  it('defines the six scopes of the plan plus deploy (spec 004) and copy (spec 115)', () => {
    const real = loadScopes(SCOPES_FILE);
    expect(Object.keys(real.scopes).sort()).toEqual([
      'contracts',
      'copy',
      'database',
      'deploy',
      'frontend',
      'specs',
      'tooling',
      'workers',
    ]);
  });
  it('routes deploy files to the deploy scope', () => {
    expect(
      scopesFor(
        ['render.yaml', 'docs/setup/manual-setup.md', 'deploy/required-env.yaml'],
        loadScopes(SCOPES_FILE),
      ),
    ).toEqual(['deploy']);
  });
  it('puts the Python smoke package in workers', () => {
    expect(
      scopesFor(['packages/py-smoke/src/py_smoke/__init__.py'], loadScopes(SCOPES_FILE)),
    ).toEqual(['workers']);
  });
});

describe('parseScopes with an empty scope', () => {
  it('rejects a scope with no body', () => {
    expect(() => parseScopes('scopes:\n  a:\n')).toThrow(/paths/);
  });
});

describe('except and triggers (spec 065)', () => {
  const c = parseScopes(`
scopes:
  frontend: { paths: ["apps/client/**"], triggers: ["tooling/snug/**"] }
  workers: { paths: ["services/**"] }
  tooling: { paths: ["tooling/**"], all: true, except: [frontend] }
`);
  it('a tooling change skips the frontend unless a trigger path changed', () => {
    expect(scopesFor(['tooling/src/other.ts'], c)).toEqual(['tooling', 'workers']);
    expect(scopesFor(['tooling/snug/baseline.yaml'], c)).toEqual([
      'frontend',
      'tooling',
      'workers',
    ]);
  });
  it('triggers do not make a file a frontend file by themselves', () => {
    expect(scopesFor(['README.md'], c)).toEqual([]);
  });
});

describe('the real scopes.yaml (spec 065)', () => {
  const real = parseScopes(readFileSync(SCOPES_FILE, 'utf8'));
  it('an ordinary tooling change does not switch on the frontend or database checks', () => {
    const hit = scopesFor(['tooling/src/gate.ts'], real);
    expect(hit).not.toContain('frontend');
    expect(hit).not.toContain('database');
    expect(hit).toContain('workers');
  });
  it('a change to the frontend or database gate code does', () => {
    expect(scopesFor(['tooling/src/snug-wrapper.ts'], real)).toContain('frontend');
    expect(scopesFor(['tooling/src/migration-tests.ts'], real)).toContain('database');
  });
});
