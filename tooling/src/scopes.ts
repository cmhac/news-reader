import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import picomatch from 'picomatch';
import { parse } from 'yaml';

export interface Scope {
  paths: string[];
  all?: boolean;
  also?: string[];
}
export interface ScopeConfig {
  scopes: Record<string, Scope>;
}

export const SCOPES_FILE = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'scopes.yaml');

export function parseScopes(text: string): ScopeConfig {
  const raw = parse(text) as { scopes?: Record<string, Partial<Scope>> } | null;
  if (!raw || typeof raw.scopes !== 'object' || raw.scopes === null) {
    throw new Error('scopes.yaml must have a top-level "scopes" map');
  }
  const names = Object.keys(raw.scopes);
  const scopes: Record<string, Scope> = {};
  for (const name of names) {
    const s = raw.scopes[name] ?? {};
    if (!Array.isArray(s.paths) || s.paths.length === 0) {
      throw new Error(`scope "${name}" needs a non-empty paths list`);
    }
    for (const other of s.also ?? []) {
      if (!names.includes(other))
        throw new Error(`scope "${name}" lists unknown scope "${other}" in also`);
    }
    scopes[name] = {
      paths: s.paths,
      ...(s.all ? { all: true } : {}),
      ...(s.also ? { also: s.also } : {}),
    };
  }
  return { scopes };
}

export function loadScopes(file: string): ScopeConfig {
  return parseScopes(readFileSync(file, 'utf8'));
}

export function scopesFor(files: string[], cfg: ScopeConfig): string[] {
  const hit = new Set<string>();
  for (const [name, scope] of Object.entries(cfg.scopes)) {
    const isMatch = picomatch(scope.paths, { dot: true });
    if (files.some((f) => isMatch(f))) {
      hit.add(name);
      if (scope.all) Object.keys(cfg.scopes).forEach((n) => hit.add(n));
      for (const other of scope.also ?? []) hit.add(other);
    }
  }
  return [...hit].sort();
}
