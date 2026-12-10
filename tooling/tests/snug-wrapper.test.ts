import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { allTargets, evaluateRun, parseBaseline, parseSnug, runAll } from '../src/snug-wrapper.js';
import { routeVariants } from '../src/routes.js';

const sample = readFileSync(new URL('./fixtures/snug-sample.yaml', import.meta.url), 'utf8');
const withError = `
viewport: { width: 1, height: 1 }
issues:
  - type: containment
    severity: error
    element: ".card"
    detail: "Exceeds parent bounds on right(12px)"
  - type: stacking
    severity: warning
    element: "ion-app"
    detail: "z-index"
`;

describe('parseSnug', () => {
  it('reads issues from real Snug 0.3.0 output', () => {
    const issues = parseSnug(sample);
    expect(issues.length).toBeGreaterThan(0);
    expect(issues.every((i) => i.severity === 'warning')).toBe(true);
    expect(issues[0]).toMatchObject({ type: 'containment', element: 'ion-app.md.ion-page' });
  });
  it('returns no issues when the report has none', () => {
    expect(parseSnug('viewport: {}\nissues: []\n')).toEqual([]);
    expect(parseSnug('viewport: {}\n')).toEqual([]);
  });
  it('rejects output that is not a Snug report', () => {
    expect(() => parseSnug('just text')).toThrow(/Snug/);
  });
});

describe('parseBaseline', () => {
  it('reads known errors', () => {
    expect(
      parseBaseline('errors:\n  - { route: /feed, width: 390, rule: containment, selector: .card }')
        .length,
    ).toBe(1);
    expect(parseBaseline('errors: []')).toEqual([]);
  });
});

describe('evaluateRun', () => {
  const key = { route: '/feed', width: 390 };
  it('fails on errors not in the baseline and reports warnings separately', () => {
    const r = evaluateRun(parseSnug(withError), key, []);
    expect(r.errors).toHaveLength(1);
    expect(r.warnings).toHaveLength(1);
  });
  it('tolerates baselined errors', () => {
    const baseline = [{ route: '/feed', width: 390, rule: 'containment', selector: '.card' }];
    expect(evaluateRun(parseSnug(withError), key, baseline).errors).toEqual([]);
  });
  it('does not apply a baseline entry to another route or width', () => {
    const baseline = [{ route: '/settings', width: 390, rule: 'containment', selector: '.card' }];
    expect(evaluateRun(parseSnug(withError), key, baseline).errors).toHaveLength(1);
  });
});

describe('runAll', () => {
  const targets = [
    { route: '/feed', width: 1280, height: 800 },
    { route: '/feed', width: 390, height: 844 },
  ];
  it('passes with only warnings', async () => {
    const out = await runAll(targets, [], async () =>
      withError.replace('severity: error', 'severity: warning'),
    );
    expect(out.errors).toEqual([]);
    expect(out.warnings).toHaveLength(4);
  });
  it('collects errors with their route and width', async () => {
    const out = await runAll(targets, [], async () => withError);
    expect(out.errors.map((e) => `${e.route}@${e.width}`)).toEqual(['/feed@1280', '/feed@390']);
  });
});

describe('allTargets', () => {
  it('pairs every route variant with desktop and phone', () => {
    const t = allTargets();
    expect(t).toHaveLength(routeVariants().length * 2);
    expect(t).toHaveLength(62);
    expect(t[0]).toEqual({ route: '/feed', width: 1280, height: 800 });
    expect(t[1]).toEqual({ route: '/feed', width: 390, height: 844 });
  });
});

describe('parseBaseline with an empty file', () => {
  it('has no known errors', () => {
    expect(parseBaseline('')).toEqual([]);
  });
});
