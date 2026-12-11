import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  chromiumPath,
  contractDeps,
  EXAMPLES,
  main,
  runExamples,
  type Example,
} from '../src/selftest.js';

const stopped: Example = {
  name: 'a',
  gate: 'g',
  run: async () => ({ rejected: true, message: '' }),
};
const missed: Example = {
  name: 'b',
  gate: 'g',
  run: async () => ({ rejected: false, message: 'slipped through' }),
};
const broken: Example = {
  name: 'c',
  gate: 'g',
  run: async () => {
    throw new Error('tool missing');
  },
};

describe('runExamples', () => {
  it('reports each example, and counts a crash as not stopped', async () => {
    const r = await runExamples([stopped, missed, broken], mkdtempSync(join(tmpdir(), 'st-')));
    expect(r.map((x) => x.rejected)).toEqual([true, false, false]);
    expect(r[2]?.message).toMatch(/could not run: tool missing/);
  });
});

describe('main', () => {
  const quiet = async (examples: Example[]) => {
    const l = console.log;
    const e = console.error;
    const errs: string[] = [];
    console.log = () => undefined;
    console.error = (m: string) => errs.push(m);
    try {
      return { code: await main([], examples), err: errs.join('\n') };
    } finally {
      console.log = l;
      console.error = e;
    }
  };
  it('passes when every example is stopped', async () => {
    expect((await quiet([stopped])).code).toBe(0);
  });
  it('fails and names what slipped through', async () => {
    const r = await quiet([stopped, missed]);
    expect(r.code).toBe(1);
    expect(r.err).toContain('b: slipped through');
  });
});

describe('the broken-change examples of the spec', () => {
  it('lists all thirteen', () => {
    expect(EXAMPLES.map((e) => e.name)).toEqual([
      'bad formatting',
      'type error',
      'failing test',
      'coverage below the floor',
      'layout overlap',
      'accessibility violation',
      'missing UI recording',
      'stale visual QA report',
      'force-push to main',
      'stale generated contract file',
      'breaking schema edit without a version bump',
      'migration without a database test',
      'spec folder without a README',
    ]);
  });

  it('are all stopped by the intended gate (13 of 13)', async () => {
    const results = await runExamples(EXAMPLES, mkdtempSync(join(tmpdir(), 'st-')));
    const missedOnes = results.filter((r) => !r.rejected).map((r) => `${r.name}: ${r.message}`);
    expect(missedOnes).toEqual([]);
  }, 170_000);
});

describe('contractDeps', () => {
  it('is empty and inert, so an example only exercises the check it names', () => {
    const d = contractDeps({ a: {} });
    expect(Object.keys(d.loadSchemas())).toEqual(['a']);
    expect(d.loadManifest()).toEqual([]);
    expect(d.loadVerdicts('ts')).toBeNull();
    expect(d.generate().size + d.committed().size + d.sourceFiles().size).toBe(0);
    expect(d.replaceGenerated(new Map())).toBeUndefined();
    expect(d.baseContract('x')).toEqual({ schemas: {}, version: null });
    expect(d.headVersion()).toBe('1.0.0');
  });
});

describe('chromiumPath', () => {
  it('uses PW_CHROMIUM_PATH when it is set', () => {
    expect(chromiumPath({ PW_CHROMIUM_PATH: '/opt/x/chromium' }, () => '/other')).toBe(
      '/opt/x/chromium',
    );
  });
  it('falls back to the browsers folder when it is not set or empty', () => {
    expect(chromiumPath({}, () => '/pw/chromium')).toBe('/pw/chromium');
    expect(chromiumPath({ PW_CHROMIUM_PATH: '' }, () => undefined)).toBeUndefined();
  });
});
