import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { loadScopes, SCOPES_FILE } from '../src/scopes.js';

const ROOT = resolve(import.meta.dirname, '..', '..');
const WORKFLOWS = join(ROOT, '.github', 'workflows');
const files = [
  ...readdirSync(WORKFLOWS).map((f) => join(WORKFLOWS, f)),
  join(ROOT, '.github', 'actions', 'setup', 'action.yml'),
  join(ROOT, '.github', 'actions', 'browsers', 'action.yml'),
];
const text = (f: string) => readFileSync(f, 'utf8');
/**
 * The workflows this feature owns. The deploy workflows (deploy-dev.yml, release.yml, spec 004)
 * deliberately use secrets set by hand in GitHub, so only the pinning and safety rules below
 * apply to them; the no-secrets and permission rules apply to the CI workflows.
 */
const CI_WORKFLOWS = [
  'ci.yml',
  'main-integrity.yml',
  'merge-audit.yml',
  'native-ios.yml',
  'native-ios-scheduled.yml',
  'native-android.yml',
  'native-android-release.yml',
  'cache-cleanup.yml',
];
const ciFiles = files.filter(
  (f) => CI_WORKFLOWS.includes(f.split('/').pop() as string) || f.includes('/actions/'),
);
const workflows = readdirSync(WORKFLOWS).map((f) => ({
  name: f,
  raw: text(join(WORKFLOWS, f)),
  doc: parse(text(join(WORKFLOWS, f))) as {
    on: Record<string, unknown>;
    permissions?: Record<string, string>;
    jobs: Record<string, { permissions?: Record<string, string>; needs?: string | string[] }>;
  },
}));

type Step = {
  id?: string;
  name?: string;
  uses?: string;
  run?: string;
  if?: string;
  env?: Record<string, string>;
  with?: Record<string, string | number | boolean>;
  'timeout-minutes'?: number;
  'continue-on-error'?: boolean;
};
type StepJob = {
  steps?: Step[];
  env?: Record<string, string>;
  permissions?: Record<string, string>;
};
const jobsOf = (w: (typeof workflows)[number]) =>
  Object.entries(w.doc.jobs as Record<string, StepJob>);
const isCheckout = (s: Step) => (s.uses ?? '').startsWith('actions/checkout@');

describe('workflow rules (spec FR-007, FR-023 to FR-025)', () => {
  it('pins every third-party action to a full commit SHA with the version in a comment', () => {
    for (const f of files) {
      for (const line of text(f).split('\n')) {
        const m = /^\s*(?:-\s+)?uses:\s+(\S+)(.*)$/.exec(line);
        if (!m || (m[1] as string).startsWith('./')) continue;
        expect(m[1], `${f}: ${line}`).toMatch(/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/);
        expect(m[2], `${f}: ${line}`).toMatch(/#\s*v\d/);
      }
    }
  });
  it('never retries, continues past failures or uses pull_request_target', () => {
    for (const f of files) {
      const t = text(f);
      expect(t, f).not.toMatch(/pull_request_target/);
      // Spec 085 (Chris, Dec 14): the Android emulator smoke test is tried once more when its
      // first attempt fails or hangs; see the Android shell tests below.
      // Spec 094: the browser install is tried up to 3 times, and only that step (see the
      // browser install tests below); no failure is ever ignored.
      if (f.endsWith('actions/browsers/action.yml')) {
        expect(t, f).not.toMatch(/continue-on-error/);
        continue;
      }
      if (!f.endsWith('native-android.yml')) expect(t, f).not.toMatch(/retry/i);
    }
  });
  // Spec 138 (Chris, Dec 27): the only steps that may carry on after failing are the first two
  // tries of a checkout (the third must pass), and the Android smoke test (spec 085).
  it('carries on past a failure only in the first two checkout tries and the Android smoke test', () => {
    for (const w of workflows) {
      for (const [name, job] of jobsOf(w)) {
        expect(job, `${w.name}/${name}`).not.toHaveProperty('continue-on-error');
        const allowed = (job.steps ?? []).filter((s) => s['continue-on-error'] !== undefined);
        for (const s of allowed) {
          const isTry = /^checkout[12]$/.test(s.id ?? '') && isCheckout(s);
          const isSmoke = w.name === 'native-android.yml' && s.id === 'smoke';
          expect(isTry || isSmoke, `${w.name}/${name}: ${s.name ?? s.uses}`).toBe(true);
        }
      }
    }
  });
  it('uses no secret in CI except the built-in token', () => {
    for (const f of ciFiles) {
      for (const m of text(f).matchAll(/secrets\.(\w+)/g)) {
        expect(m[1], f).toBe('GITHUB_TOKEN');
      }
    }
  });
  it('defaults every CI workflow to read-only contents and limits write permissions', () => {
    for (const w of workflows.filter((w) => CI_WORKFLOWS.includes(w.name))) {
      expect(w.doc.permissions, w.name).toEqual({ contents: 'read' });
      for (const [job, def] of Object.entries(w.doc.jobs)) {
        const writes = Object.entries(def.permissions ?? {})
          .filter(([, v]) => v === 'write')
          .map(([k]) => k);
        if (writes.length === 0) continue;
        // Spec 032: the cache clean-up may delete caches (actions: write) and nothing more.
        if (w.name === 'cache-cleanup.yml') expect(writes, `${w.name}/${job}`).toEqual(['actions']);
        else
          expect(['main-integrity.yml', 'merge-audit.yml'], `${w.name}/${job}`).toContain(w.name);
      }
    }
  });
  it('closes no issue (issues are closed only by Chris)', () => {
    for (const f of files) {
      expect(text(f), f).not.toMatch(/issue close|state:\s*['"]?closed|issues\.update/i);
    }
  });
});

describe('ci.yml', () => {
  const ci = workflows.find((w) => w.name === 'ci.yml');
  it('has one run-<scope> job for every scope in scopes.yaml, plus files, and a CI summary that needs them all', () => {
    const scopes = Object.keys(loadScopes(SCOPES_FILE).scopes);
    const jobs = Object.keys(ci?.doc.jobs ?? {});
    for (const s of [...scopes, 'files']) expect(jobs).toContain(`run-${s}`);
    const needs = ci?.doc.jobs['ci-summary']?.needs as string[];
    for (const j of jobs.filter((j) => j !== 'ci-summary')) expect(needs).toContain(j);
  });
  it('runs on pull requests and on pushes to main only', () => {
    expect(Object.keys(ci?.doc.on ?? {}).sort()).toEqual(['pull_request', 'push']);
  });
  it('runs the Desktop native shell check on frontend changes; Android and iOS never run here (specs 031, 085)', () => {
    type Job = { if?: string; uses?: string; 'timeout-minutes'?: number; steps?: unknown[] };
    const jobs = ci?.doc.jobs as Record<string, Job>;
    // Spec 094: 'heavy' is frontend && not the cheap ready run; see the ready-run tests below.
    expect(jobs['run-desktop']?.if).toBe("needs.scopes.outputs.heavy == 'true'");
    expect(jobs['run-desktop']?.['timeout-minutes']).toBeGreaterThan(0);
    // iOS (spec 031, Dec 10) and Android (spec 085, Dec 14) run on release tags and by hand only:
    // no pull request job, no label trigger, and CI summary does not wait for them.
    expect(jobs['run-ios']).toBeUndefined();
    expect(jobs['run-android']).toBeUndefined();
    expect(ci?.raw).not.toContain('native-ios.yml');
    expect(ci?.raw).not.toContain('native-android.yml');
    expect(ci?.raw).not.toContain('labeled');
    expect(ci?.doc.jobs['ci-summary']?.needs).not.toContain('run-android');
    expect(ci?.raw).toContain('"desktop":"%s"');
    expect(ci?.raw).not.toContain('"android":"%s"');
  });
  it('runs the Android check on release tags and by hand, in the same way as iOS (spec 085)', () => {
    const reusable = workflows.find((w) => w.name === 'native-android.yml');
    expect(Object.keys(reusable?.doc.on ?? {})).toEqual(['workflow_call']);
    const caller = workflows.find((w) => w.name === 'native-android-release.yml');
    expect(caller?.doc.on).toEqual({ push: { tags: ['v*'] }, workflow_dispatch: null });
    const jobs = Object.values(caller?.doc.jobs ?? {}) as { uses?: string }[];
    expect(jobs.map((j) => j.uses)).toEqual(['./.github/workflows/native-android.yml']);
  });
  it('gives every native job and every wait for a device a time limit', () => {
    const ios = workflows.find((w) => w.name === 'native-ios.yml');
    expect(Object.keys(ios?.doc.on ?? {})).toEqual(['workflow_call']);
    const android = workflows.find((w) => w.name === 'native-android.yml');
    for (const w of [ci, ios, android]) {
      for (const [name, job] of Object.entries(w?.doc.jobs ?? {}) as [
        string,
        {
          'runs-on'?: string;
          'timeout-minutes'?: number;
          steps?: { uses?: string; run?: string; 'timeout-minutes'?: number }[];
        },
      ][]) {
        const steps = job.steps ?? [];
        const device = steps.filter(
          (s) => s.uses?.startsWith('reactivecircus/') || /smoke/.test(s.run ?? ''),
        );
        if (device.length === 0) continue;
        expect(job['timeout-minutes'], name).toBeGreaterThan(0);
        for (const s of device)
          expect(s['timeout-minutes'], `${name}: ${s.uses ?? s.run}`).toBeGreaterThan(0);
      }
    }
    const scheduled = workflows.find((w) => w.name === 'native-ios-scheduled.yml');
    // Both release channels (vX.Y.Z-dev.N and vX.Y.Z) and by hand; no weekly run (spec 031).
    expect(scheduled?.doc.on).toEqual({ push: { tags: ['v*'] }, workflow_dispatch: null });
  });
  it('names its summary job "CI summary"', () => {
    expect(ci?.raw).toMatch(/ci-summary:\n\s+name: CI summary/);
  });
});

/** Spec 136: a stalled download is ended by git, so the checkout step fetches again (issue 247). */
describe('stalled checkout limits (spec 136 FR-001, FR-002)', () => {
  const LIMITS = { GIT_HTTP_LOW_SPEED_LIMIT: 1000, GIT_HTTP_LOW_SPEED_TIME: 60 };
  type Env = Record<string, string | number>;
  const checkingOut = workflows.filter((w) => /uses:\s+actions\/checkout@/.test(w.raw));
  it('finds the workflows that check out the repository', () => {
    expect(checkingOut.map((w) => w.name)).toContain('ci.yml');
  });
  it('sets both low-speed limits for the whole of every workflow that checks out', () => {
    for (const w of checkingOut) {
      const env = (w.doc as { env?: Env }).env ?? {};
      expect(env, w.name).toMatchObject(LIMITS);
    }
  });
  it('lets no job or step override them', () => {
    for (const w of checkingOut) {
      for (const [name, job] of Object.entries(
        w.doc.jobs as Record<string, { env?: Env; steps?: { env?: Env }[] }>,
      )) {
        for (const env of [job.env, ...(job.steps ?? []).map((s) => s.env)]) {
          for (const k of Object.keys(LIMITS))
            expect(env ?? {}, `${w.name}/${name}`).not.toHaveProperty(k);
        }
      }
    }
  });
});

/** Spec 138: a checkout is cut off at 2 minutes and tried up to 3 times (issue 247). */
describe('capped checkout tries (spec 138 FR-001 to FR-004, FR-006)', () => {
  const jobs = workflows.flatMap((w) =>
    jobsOf(w)
      .filter(([, j]) => (j.steps ?? []).some(isCheckout))
      .map(([name, j]) => ({ where: `${w.name}/${name}`, steps: j.steps ?? [] })),
  );
  it('covers the jobs that check out', () => {
    expect(jobs.map((j) => j.where)).toContain('ci.yml/scopes');
  });
  it('starts every such job with 3 identical tries, each cut off at 2 minutes', () => {
    for (const { where, steps } of jobs) {
      expect(steps.filter(isCheckout), where).toHaveLength(3);
      const tries = [steps[0], steps[2], steps[4]] as Step[];
      tries.forEach((s, i) => {
        expect(isCheckout(s), `${where} try ${i + 1}`).toBe(true);
        expect(s.uses, where).toBe(tries[0]?.uses);
        expect(s.with, where).toEqual(tries[0]?.with);
        expect(s['timeout-minutes'], `${where} try ${i + 1}`).toBe(2);
        expect(s.name, where).toBe(`Check out (try ${i + 1} of 3)`);
      });
    }
  });
  it('runs a further try only after a failed one, and fails the job when the third fails', () => {
    for (const { where, steps } of jobs) {
      const [first, , second, , third] = steps as [Step, Step, Step, Step, Step];
      expect([first.id, second.id], where).toEqual(['checkout1', 'checkout2']);
      expect(first.if, where).toBeUndefined();
      expect(second.if, where).toBe("steps.checkout1.outcome == 'failure'");
      expect(third.if, where).toBe("steps.checkout2.outcome == 'failure'");
      expect(first['continue-on-error'], where).toBe(true);
      expect(second['continue-on-error'], where).toBe(true);
      expect(third['continue-on-error'], where).toBeUndefined();
    }
  });
  it('stops leftover git processes and removes the partial copy before each further try', () => {
    for (const { where, steps } of jobs) {
      for (const n of [1, 2]) {
        const clear = steps[n * 2 - 1] as Step & { shell?: string };
        expect(clear.if, where).toBe(`steps.checkout${n}.outcome == 'failure'`);
        expect(clear.shell, where).toBe('bash');
        expect(clear.run, where).toContain('pkill -x git || true');
        expect(clear.run, where).toContain('pkill -f git-remote-http || true');
        expect(clear.run, where).toContain('rm -rf "$GITHUB_WORKSPACE/.git"');
      }
    }
  });
  it('lets no later step run code after a failed checkout', () => {
    for (const { where, steps } of jobs) {
      for (const s of steps.slice(5)) {
        if (!/(always|failure|cancelled)\(\)/.test(s.if ?? '')) continue;
        expect(s.uses ?? '', `${where}: ${s.name ?? s.run}`).toMatch(/^actions\/upload-artifact@/);
      }
    }
  });
});

/** Spec 032: keep Gradle's downloads and the emulator between runs; keep total cache use at 7 GB. */
const isCache = (s: Step, path: string) =>
  (s.uses ?? '').startsWith('actions/cache@') && String(s.with?.path ?? '').includes(path);
const GRADLE_HASHED = [
  'apps/client/android/**/*.gradle*',
  'apps/client/android/**/gradle-wrapper.properties',
  'apps/client/android/gradle.properties',
  'node_modules/.pnpm/@capacitor+android@*/node_modules/@capacitor/android/capacitor/build.gradle',
];

describe('Gradle caching (spec 032 FR-001 to FR-005, FR-007)', () => {
  const gradleJobs = workflows.flatMap((w) =>
    jobsOf(w)
      .filter(([, j]) =>
        (j.steps ?? []).some((s) => /gradlew|native:android:build/.test(s.run ?? '')),
      )
      .map(([name, j]) => ({ where: `${w.name}/${name}`, steps: j.steps ?? [] })),
  );
  it('finds the Android shell job', () => {
    expect(gradleJobs.map((j) => j.where)).toContain('native-android.yml/android');
  });
  it('restores the Gradle copy before every Gradle build, keyed on the Android build files', () => {
    for (const { where, steps } of gradleJobs) {
      const build = steps.findIndex((s) => /gradlew|native:android:build/.test(s.run ?? ''));
      const cache = steps.findIndex((s) => isCache(s, '~/.gradle/caches/modules-2'));
      expect(cache, where).toBeGreaterThanOrEqual(0);
      expect(cache, where).toBeLessThan(build);
      const w = steps[cache]?.with ?? {};
      const path = String(w.path);
      expect(path, where).toContain('~/.gradle/wrapper/dists');
      expect(path, where).toContain('!~/.gradle/caches/modules-2/*.lock');
      expect(path, where).toContain('!~/.gradle/caches/modules-2/gc.properties');
      const key = String(w.key);
      expect(key.startsWith('gradle-${{ runner.os }}-${{ hashFiles('), where).toBe(true);
      for (const f of GRADLE_HASHED) expect(key, where).toContain(`'${f}'`);
      expect(String(w['restore-keys']).trim(), where).toBe('gradle-${{ runner.os }}-');
      expect(w, where).not.toHaveProperty('fail-on-cache-miss');
    }
  });
});

describe("Google's Maven Central mirror in every Gradle job", () => {
  const MIRROR = '.github/gradle/maven-central-mirror.gradle';
  const gradleJobs = workflows.flatMap((w) =>
    jobsOf(w)
      .filter(([, j]) =>
        (j.steps ?? []).some((s) => /gradlew|native:android:build/.test(s.run ?? '')),
      )
      .map(([name, j]) => ({ where: `${w.name}/${name}`, steps: j.steps ?? [] })),
  );
  it('installs the mirror init script before every Gradle build', () => {
    expect(gradleJobs.length).toBeGreaterThan(0);
    for (const { where, steps } of gradleJobs) {
      const build = steps.findIndex((s) => /gradlew|native:android:build/.test(s.run ?? ''));
      const mirror = steps.findIndex(
        (s) => (s.run ?? '').includes(MIRROR) && (s.run ?? '').includes('~/.gradle/init.d/'),
      );
      expect(mirror, where).toBeGreaterThanOrEqual(0);
      expect(mirror, where).toBeLessThan(build);
    }
  });
  it('puts the mirror first for project and plugin repositories and keeps Android artifacts on google()', () => {
    const init = text(join(ROOT, MIRROR));
    expect(init).toContain("'https://maven-central.storage-download.googleapis.com/maven2/'");
    expect(init).toMatch(
      /allprojects\s*\{\s*addMirror\(buildscript\.repositories\)\s*addMirror\(repositories\)/,
    );
    expect(init).toContain("excludeGroupByRegex 'androidx\\\\..*'");
  });
});

describe('emulator caching in the Android shell job (spec 032 FR-009, FR-010)', () => {
  const android = workflows.find((w) => w.name === 'native-android.yml');
  const job = (android?.doc.jobs as Record<string, StepJob>)['android'] ?? {};
  const steps = job.steps ?? [];
  const emulator = steps.filter((s) => (s.uses ?? '').startsWith('reactivecircus/'));
  const at = (pred: (s: Step) => boolean) => steps.findIndex(pred);
  it('keeps the emulator settings in one place', () => {
    for (const k of ['EMU_API', 'EMU_TARGET', 'EMU_ARCH', 'EMU_DISK', 'EMU_SNAPSHOT_VERSION'])
      expect(job.env, k).toHaveProperty(k);
    for (const s of emulator) {
      expect(s.with?.['api-level']).toBe('${{ env.EMU_API }}');
      expect(s.with?.target).toBe('${{ env.EMU_TARGET }}');
      expect(s.with?.arch).toBe('${{ env.EMU_ARCH }}');
    }
    // Only the step that makes the emulator sets its hardware; setting it again in the smoke step
    // appends to config.ini and the emulator refuses the snapshot ("different AVD configuration").
    const [snap, smoke, retry] = emulator as [Step, Step, Step];
    expect(snap.with?.['disk-size']).toBe('${{ env.EMU_DISK }}');
    for (const s of [smoke, retry]) {
      expect(s.with?.['disk-size']).toBe('');
      expect(s.with?.cores).toBe('');
    }
  });
  it('caches the system image and the virtual device before the emulator starts', () => {
    const sys = at((s) => isCache(s, 'system-images'));
    const avd = at((s) => isCache(s, '~/.android/avd/*'));
    const first = at((s) => (s.uses ?? '').startsWith('reactivecircus/'));
    expect(sys).toBeGreaterThanOrEqual(0);
    expect(avd).toBeGreaterThanOrEqual(0);
    expect(Math.max(sys, avd)).toBeLessThan(first);
    expect(String(steps[sys]?.with?.path)).toContain('${{ env.ANDROID_SDK }}/system-images/');
    expect(String(steps[sys]?.with?.key)).toMatch(/^sysimg-\$\{\{ runner\.os \}\}-/);
    expect(String(steps[avd]?.with?.path)).toContain('~/.android/adb*');
    expect(String(steps[avd]?.with?.key)).toMatch(
      /^avd-\$\{\{ runner\.os \}\}-.*\$\{\{ env\.EMU_DISK \}\}-s\$\{\{ env\.EMU_SNAPSHOT_VERSION \}\}-\$\{\{ env\.RUNNER_IMAGE \}\}$/,
    );
    const envStep = at((s) => /ANDROID_SDK=\$ANDROID_HOME/.test(s.run ?? ''));
    expect(envStep).toBeGreaterThanOrEqual(0);
    expect(envStep).toBeLessThan(sys);
  });
  it('makes the snapshot only on a miss, and never saves over it in the smoke test', () => {
    const avdId = steps.find((s) => isCache(s, '~/.android/avd/*'))?.id;
    expect(avdId).toBeTruthy();
    expect(emulator).toHaveLength(3);
    const [snap, smoke, retry] = emulator as [Step, Step, Step];
    expect(snap.if).toBe(`steps.${avdId}.outputs.cache-hit != 'true'`);
    expect(String(snap.with?.['emulator-options'])).not.toContain('-no-snapshot');
    for (const s of [smoke, retry]) {
      expect(String(s.with?.['emulator-options'])).toContain('-no-snapshot-save');
      expect(String(s.with?.['emulator-options'])).not.toMatch(/-no-snapshot(\s|$)/);
    }
    for (const s of emulator) {
      expect(s.with?.['force-avd-creation']).toBe(false);
      expect(s['timeout-minutes']).toBeGreaterThan(0);
    }
    expect(String(smoke.with?.script)).toContain('android-smoke.mjs');
  });
  it('caps each smoke attempt at 5 minutes and retries once, only after a failure (spec 085 FR-001 to FR-004)', () => {
    const [, smoke, retry] = emulator as [Step, Step, Step];
    expect(smoke.id).toBe('smoke');
    expect(smoke['timeout-minutes']).toBe(5);
    expect(smoke['continue-on-error']).toBe(true);
    expect(smoke.if).toBeUndefined();
    expect(retry['timeout-minutes']).toBe(5);
    expect(retry.if).toBe("steps.smoke.outcome == 'failure'");
    // The second failure must fail the job.
    expect(retry['continue-on-error']).toBeUndefined();
    // Same settings and script as the first attempt.
    expect(retry.with).toEqual(smoke.with);
    expect(retry.env).toEqual(smoke.env);
    // A hung first emulator is stopped between the attempts, only when the first one failed.
    const iSmoke = steps.indexOf(smoke);
    const iRetry = steps.indexOf(retry);
    const stop = steps.slice(iSmoke + 1, iRetry);
    expect(stop).toHaveLength(1);
    expect(stop[0]?.if).toBe("steps.smoke.outcome == 'failure'");
    expect(stop[0]?.run).toContain('adb emu kill');
    expect(stop[0]?.run).toContain('qemu-system');
    // The screenshots are kept whatever happened, and come after both attempts.
    const upload = steps.findIndex((s) => (s.uses ?? '').startsWith('actions/upload-artifact@'));
    expect(upload).toBeGreaterThan(iRetry);
    expect(steps[upload]?.if).toBe('always()');
  });
});

describe('cache-cleanup.yml (spec 032 FR-011, FR-012)', () => {
  const w = workflows.find((x) => x.name === 'cache-cleanup.yml');
  it('runs when a pull request closes, daily and by hand', () => {
    expect(w?.doc.on).toMatchObject({
      pull_request: { types: ['closed'] },
      schedule: [{ cron: expect.any(String) }],
      workflow_dispatch: null,
    });
    expect((w?.doc.on.schedule as unknown[]).length).toBe(1);
  });
  it('can manage caches and nothing else, and runs the default branch code', () => {
    expect(w?.doc.permissions).toEqual({ contents: 'read' });
    const jobs = jobsOf(w as (typeof workflows)[number]);
    expect(jobs).toHaveLength(1);
    const [, job] = jobs[0] as [string, StepJob];
    expect(job.permissions).toEqual({ contents: 'read', actions: 'write' });
    const checkout = (job.steps ?? []).find((s) => (s.uses ?? '').startsWith('actions/checkout@'));
    expect(checkout?.with?.ref).toBe('${{ github.event.repository.default_branch }}');
    const run = (job.steps ?? []).map((s) => s.run ?? '').join('\n');
    expect(run).toContain('pnpm gate cache-budget --max-gb 7');
    expect(run).toContain('--closed-pr');
  });
});

/** Spec 094: the ready run reuses a green result; every other event runs every gate. */
describe('ready-for-review run (spec 094 FR-001 to FR-004)', () => {
  const ci = workflows.find((w) => w.name === 'ci.yml');
  type J = {
    if?: string;
    permissions?: Record<string, string>;
    outputs?: Record<string, string>;
    steps?: {
      id?: string;
      if?: string;
      uses?: string;
      run?: string;
      env?: Record<string, string>;
    }[];
  };
  const jobs = ci?.doc.jobs as unknown as Record<string, J>;
  const scopes = jobs['scopes'] as J;
  it('lets the scopes job read check runs and decide only on ready_for_review', () => {
    expect(scopes.permissions?.checks).toBe('read');
    const reuse = (scopes.steps ?? []).find((s) => s.id === 'reuse');
    expect(reuse?.run).toBe('pnpm gate ci-reuse');
    expect(reuse?.if).toBe("github.event.action == 'ready_for_review'");
    expect(reuse?.env?.HEAD_SHA).toBe('${{ github.event.pull_request.head.sha }}');
    const setup = (scopes.steps ?? []).find((s) => s.uses === './.github/actions/setup');
    expect(setup?.if).toBe("github.event.action == 'ready_for_review'");
    expect(ci?.raw).toContain('types: [opened, synchronize, reopened, ready_for_review]');
  });
  it('turns every scope except frontend off when reusing, and nothing else', () => {
    const out = scopes.outputs ?? {};
    for (const k of ['workers', 'contracts', 'database', 'specs', 'tooling', 'deploy'])
      expect(out[k], k).toBe(
        `\${{ steps.filter.outputs.${k} == 'true' && steps.reuse.outputs.reuse != 'true' && 'true' || 'false' }}`,
      );
    expect(out['frontend']).toBe('${{ steps.filter.outputs.frontend }}');
    expect(out['files']).toBe("${{ steps.reuse.outputs.reuse != 'true' && 'true' || 'false' }}");
    expect(out['heavy']).toBe(
      "${{ steps.filter.outputs.frontend == 'true' && steps.reuse.outputs.reuse != 'true' && 'true' || 'false' }}",
    );
  });
  it('keeps the Playwright shards and the desktop check on every run except the reused one', () => {
    expect(jobs['run-frontend-e2e']?.if).toBe("needs.scopes.outputs.heavy == 'true'");
    expect(jobs['run-desktop']?.if).toBe("needs.scopes.outputs.heavy == 'true'");
    expect(jobs['run-files']?.if).toBe("needs.scopes.outputs.files == 'true'");
    expect(jobs['run-frontend']?.if).toBe("needs.scopes.outputs.frontend == 'true'");
    expect(ci?.raw).toContain('matrix:\n        shard: [1, 2, 3]');
  });
  it('runs only the early frontend stage when reusing, the early and main stages otherwise', () => {
    const run = (jobs['run-frontend']?.steps ?? []).map((s) => s.run ?? '').join('\n');
    expect(run).toContain(
      "--stage ${{ needs.scopes.outputs.reuse == 'true' && 'early' || 'early,main' }}",
    );
  });
  it('repeats the interface text check on the ready run, when its review turns strict (spec 115)', () => {
    expect(scopes.outputs?.['copy']).toBe('${{ steps.filter.outputs.copy }}');
    expect(jobs['run-copy']?.if).toBe("needs.scopes.outputs.copy == 'true'");
    expect(ci?.raw).toMatch(/run-copy:[\s\S]*?NR_PR_DRAFT[\s\S]*?ci-run --scope copy/);
    expect(ci?.raw).toContain('"$FRONTEND" "$COPY"');
  });
  it('tells the summary which scopes were skipped on purpose', () => {
    expect(ci?.raw).toContain('"files":"%s"');
    expect(ci?.raw).toContain('"$FILES" "$FRONTEND"');
    expect(ci?.raw).toContain('"$HEAVY" "$HEAVY"');
  });
});

describe('browser install step (spec 094 FR-005)', () => {
  const action = parse(text(join(ROOT, '.github', 'actions', 'browsers', 'action.yml'))) as {
    runs: { steps: { name?: string; run?: string }[] };
  };
  const install = action.runs.steps.find((s) => /Install Chromium/.test(s.name ?? ''));
  it('drops the Microsoft apt source before installing the system packages', () => {
    const run = install?.run ?? '';
    const drop = run.indexOf('packages.microsoft.com');
    expect(drop).toBeGreaterThanOrEqual(0);
    expect(
      run.indexOf("grep -rl 'packages.microsoft.com' /etc/apt/sources.list.d"),
    ).toBeGreaterThanOrEqual(0);
    expect(run.indexOf('playwright install --with-deps chromium')).toBeGreaterThan(drop);
  });
  it('tries the install up to 3 times and fails after the third', () => {
    const run = install?.run ?? '';
    expect(run).toContain('for attempt in 1 2 3; do');
    expect(run).toContain('if [ "$attempt" = 3 ]; then');
    expect(run).toContain('exit 1');
    expect(run).not.toMatch(/\|\|\s*true/);
  });
});
