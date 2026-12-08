import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { handle } from '../src/session-context.js';

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'sc-'));
});
const ctx = (out: string | undefined) =>
  JSON.parse(out as string).hookSpecificOutput.additionalContext as string;

describe('session-context', () => {
  it('adds the feature context as session context', async () => {
    mkdirSync(join(root, '.specify'));
    writeFileSync(
      join(root, '.specify/feature.json'),
      JSON.stringify({ feature_directory: 'specs/003-agent-skills-and-hooks' }),
    );
    const text = ctx(await handle({}, { root, fetchChecks: async () => 'build: success' }));
    expect(text).toMatch(/Feature 003 \(agent-skills-and-hooks\)/);
    expect(text).toMatch(/PR checks: build: success/);
    expect(
      JSON.parse((await handle({}, { root, fetchChecks: async () => '' })) as string)
        .hookSpecificOutput.hookEventName,
    ).toBe('SessionStart');
  });

  it('says so when there is no feature file instead of failing', async () => {
    const text = ctx(await handle({}, { root, fetchChecks: async () => 'x' }));
    expect(text).toMatch(/No current feature/);
    expect(text).toMatch(/pnpm gate feature-context/);
  });

  it('says checks are unavailable when the lookup fails', async () => {
    mkdirSync(join(root, '.specify'));
    writeFileSync(
      join(root, '.specify/feature.json'),
      JSON.stringify({ feature_directory: 'specs/003-x' }),
    );
    const text = ctx(
      await handle(
        {},
        {
          root,
          fetchChecks: async () => {
            throw new Error('offline');
          },
        },
      ),
    );
    expect(text).toMatch(/unavailable/);
  });
});
