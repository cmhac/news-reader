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
      expect(t, f).not.toMatch(/continue-on-error/);
      expect(t, f).not.toMatch(/pull_request_target/);
      expect(t, f).not.toMatch(/retry/i);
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
  it('runs the native shell checks (spec 027): Android and desktop on frontend changes, iOS only with the ios label', () => {
    type Job = { if?: string; uses?: string; 'timeout-minutes'?: number; steps?: unknown[] };
    const jobs = ci?.doc.jobs as Record<string, Job>;
    for (const j of ['run-android', 'run-desktop']) {
      expect(jobs[j]?.if, j).toBe("needs.scopes.outputs.frontend == 'true'");
      expect(jobs[j]?.['timeout-minutes'], j).toBeGreaterThan(0);
    }
    expect(jobs['run-ios']?.if).toContain(
      "contains(github.event.pull_request.labels.*.name, 'ios')",
    );
    expect(jobs['run-ios']?.uses).toBe('./.github/workflows/native-ios.yml');
    expect((ci?.doc.on as { pull_request: { types: string[] } }).pull_request.types).toContain(
      'labeled',
    );
    for (const key of ['android', 'desktop', 'ios']) expect(ci?.raw).toContain(`"${key}":"%s"`);
  });
  it('gives every native job and every wait for a device a time limit', () => {
    const ios = workflows.find((w) => w.name === 'native-ios.yml');
    expect(Object.keys(ios?.doc.on ?? {})).toEqual(['workflow_call']);
    for (const w of [ci, ios]) {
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
    expect(scheduled?.doc.on).toEqual({
      push: { tags: ['v*'] },
      schedule: [{ cron: '0 9 * * 1' }],
      workflow_dispatch: null,
    });
  });
  it('names its summary job "CI summary"', () => {
    expect(ci?.raw).toMatch(/ci-summary:\n\s+name: CI summary/);
  });
});

/** Spec 032: keep Gradle's downloads and the emulator between runs; keep total cache use at 7 GB. */
type Step = {
  id?: string;
  name?: string;
  uses?: string;
  run?: string;
  if?: string;
  env?: Record<string, string>;
  with?: Record<string, string | number | boolean>;
  'timeout-minutes'?: number;
};
type StepJob = {
  steps?: Step[];
  env?: Record<string, string>;
  permissions?: Record<string, string>;
};
const jobsOf = (w: (typeof workflows)[number]) =>
  Object.entries(w.doc.jobs as Record<string, StepJob>);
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
    expect(gradleJobs.map((j) => j.where)).toContain('ci.yml/run-android');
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
  const ci = workflows.find((w) => w.name === 'ci.yml');
  const job = (ci?.doc.jobs as Record<string, StepJob>)['run-android'] ?? {};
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
    const [snap, smoke] = emulator as [Step, Step];
    expect(snap.with?.['disk-size']).toBe('${{ env.EMU_DISK }}');
    expect(smoke.with?.['disk-size']).toBe('');
    expect(smoke.with?.cores).toBe('');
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
    expect(emulator).toHaveLength(2);
    const [snap, smoke] = emulator as [Step, Step];
    expect(snap.if).toBe(`steps.${avdId}.outputs.cache-hit != 'true'`);
    expect(String(snap.with?.['emulator-options'])).not.toContain('-no-snapshot');
    expect(String(smoke.with?.['emulator-options'])).toContain('-no-snapshot-save');
    expect(String(smoke.with?.['emulator-options'])).not.toMatch(/-no-snapshot(\s|$)/);
    for (const s of emulator) {
      expect(s.with?.['force-avd-creation']).toBe(false);
      expect(s['timeout-minutes']).toBeGreaterThan(0);
    }
    expect(String(smoke.with?.script)).toContain('android-smoke.mjs');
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
