import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const repo = resolve(import.meta.dirname, '../../..');
const read = (p: string) => readFileSync(resolve(repo, p), 'utf8');

interface Row {
  hook: string;
  event: string;
  script: string;
  lefthook: string[];
  ci: string;
  gap: string;
}
interface Settings {
  hooks: Record<
    string,
    { matcher?: string; hooks: { type: string; command: string; timeout?: number }[] }[]
  >;
}

const rows = JSON.parse(read('tooling/claude-hooks/mapping.json')) as Row[];
const settings = JSON.parse(read('.claude/settings.json')) as Settings;
const lefthook = parse(read('lefthook.yml')) as Record<string, { jobs?: { name: string }[] }>;
const mappingDoc = read('specs/003-agent-skills-and-hooks/contracts/mapping.md');

const configured = Object.entries(settings.hooks).flatMap(([event, groups]) =>
  groups.flatMap((g) =>
    g.hooks.map((h) => ({
      event,
      timeout: h.timeout,
      type: h.type,
      script: /tooling\/claude-hooks\/src\/([\w-]+\.ts)/.exec(h.command)?.[1],
    })),
  ),
);

describe('hook mapping', () => {
  it('has a row for every hook configured in .claude/settings.json (Mapping row.script)', () => {
    for (const c of configured) {
      expect(c.script, 'hook command must run a script in tooling/claude-hooks/src').toBeTruthy();
      const row = rows.find((r) => r.script === c.script && r.event === c.event);
      expect(row, `no mapping row for ${c.event} ${c.script}`).toBeDefined();
    }
  });

  it('has no row for a hook that is not configured', () => {
    for (const r of rows) {
      expect(
        configured.some((c) => c.script === r.script && c.event === r.event),
        `row ${r.hook} is not in settings.json`,
      ).toBe(true);
    }
  });

  it('gives every hook a timeout and the command type (Hook entry.timeout)', () => {
    for (const c of configured) {
      expect(c.type).toBe('command');
      expect(c.timeout, `${c.script} needs a timeout`).toBeGreaterThan(0);
    }
  });

  it('names real Lefthook jobs or says why there are none (Mapping row.lefthook)', () => {
    for (const r of rows) {
      expect(r.lefthook.length, `${r.hook} lefthook`).toBeGreaterThan(0);
      for (const ref of r.lefthook) {
        if (ref.startsWith('none: ')) {
          expect(ref.length).toBeGreaterThan('none: '.length + 5);
          continue;
        }
        const [stage, ...rest] = ref.split(': ');
        const name = rest.join(': ');
        const jobs = lefthook[stage ?? '']?.jobs ?? [];
        expect(
          jobs.some((j) => j.name === name),
          `${r.hook}: no Lefthook job "${name}" in ${stage}`,
        ).toBe(true);
      }
    }
  });

  it('names a CI check or the spec that will add it (Mapping row.ci)', () => {
    for (const r of rows) {
      expect(r.ci, `${r.hook} ci`).toMatch(/^(pending: spec-\d{3}.+|none: .{6,}|[A-Za-z].{2,})$/);
    }
  });

  it('no longer waits on spec 002, which has merged', () => {
    for (const r of rows) expect(r.ci, r.hook).not.toMatch(/pending/);
    expect(mappingDoc).not.toMatch(/pending: spec/);
  });

  it('records what cannot be closed, even when the answer is nothing (Mapping row.gap)', () => {
    for (const r of rows) expect(r.gap.trim().length, `${r.hook} gap`).toBeGreaterThan(3);
  });

  it('is mirrored in the human table in contracts/mapping.md', () => {
    for (const r of rows) {
      expect(mappingDoc.toLowerCase(), r.hook).toContain(r.hook.toLowerCase());
    }
  });

  it('has an existing script for every row', () => {
    for (const r of rows) {
      expect(existsSync(resolve(repo, 'tooling/claude-hooks/src', r.script)), r.script).toBe(true);
    }
  });
});
