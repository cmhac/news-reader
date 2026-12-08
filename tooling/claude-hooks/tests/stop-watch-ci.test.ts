import { describe, expect, it } from 'vitest';
import { handle, type CheckRun } from '../src/stop-watch-ci.js';

const run = (name: string, status: string, conclusion: string | null = null): CheckRun => ({
  name,
  status,
  conclusion,
});
const deps = (runs: CheckRun[] | null, warn: string[] = []) => ({
  fetchRuns: async () => runs,
  warn: (s: string) => warn.push(s),
});

describe('stop-watch-ci', () => {
  it('blocks while checks are running and names them', async () => {
    const out = JSON.parse(
      (await handle(
        {},
        deps([run('build', 'in_progress'), run('lint', 'completed', 'success')]),
      )) as string,
    );
    expect(out.decision).toBe('block');
    expect(out.reason).toMatch(/build: in_progress/);
    expect(out.reason).toMatch(/watch-ci/);
    expect(out.reason).not.toMatch(/lint/);
  });
  it('blocks on a failing check', async () => {
    const out = JSON.parse(
      (await handle({}, deps([run('test', 'completed', 'failure')]))) as string,
    );
    expect(out.reason).toMatch(/test: failure/);
  });
  it.each(['timed_out', 'cancelled', 'action_required', 'startup_failure'])(
    'blocks on %s',
    async (c) => {
      expect(await handle({}, deps([run('x', 'completed', c)]))).toMatch(/block/);
    },
  );
  it('allows when everything is green or skipped', async () => {
    expect(
      await handle(
        {},
        deps([
          run('a', 'completed', 'success'),
          run('b', 'completed', 'skipped'),
          run('c', 'completed', 'neutral'),
        ]),
      ),
    ).toBeUndefined();
  });
  it('allows when there are no checks yet or the lookup is unavailable', async () => {
    expect(await handle({}, deps([]))).toBeUndefined();
    expect(await handle({}, deps(null))).toBeUndefined();
  });
  it('allows when the lookup throws', async () => {
    const warn: string[] = [];
    const out = await handle(
      {},
      {
        fetchRuns: async () => {
          throw new Error('offline');
        },
        warn: (s) => warn.push(s),
      },
    );
    expect(out).toBeUndefined();
    expect(warn[0]).toMatch(/offline/);
  });
  it('does not loop: allows with a note when the stop hook is already active', async () => {
    const warn: string[] = [];
    expect(
      await handle({ stop_hook_active: true }, deps([run('build', 'queued')], warn)),
    ).toBeUndefined();
    expect(warn[0]).toMatch(/build: queued/);
  });
});
