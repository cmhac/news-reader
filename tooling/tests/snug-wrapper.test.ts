import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  allTargets,
  evaluateRun,
  keepsRatio,
  parseBaseline,
  parseSnug,
  runAll,
  type FitProbe,
} from '../src/snug-wrapper.js';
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
  const noProbe: FitProbe = async () => {
    throw new Error('probe must not run without aspect-ratio errors');
  };
  it('passes with only warnings', async () => {
    const out = await runAll(
      targets,
      [],
      async () => withError.replace('severity: error', 'severity: warning'),
      noProbe,
    );
    expect(out.errors).toEqual([]);
    expect(out.warnings).toHaveLength(4);
  });
  it('collects errors with their route and width', async () => {
    const out = await runAll(targets, [], async () => withError, noProbe);
    expect(out.errors.map((e) => `${e.route}@${e.width}`)).toEqual(['/feed@1280', '/feed@390']);
  });
  const ratio = `
viewport: { width: 1, height: 1 }
issues:
  - type: aspect-ratio
    severity: error
    element: "img.thumb"
    detail: "Aspect ratio distorted. Distortion: 44%"
  - type: aspect-ratio
    severity: error
    element: "img.stretched"
    detail: "Aspect ratio distorted. Distortion: 30%"
`;
  it('turns a cropped (object-fit) image into a visible warning but keeps a stretched one an error', async () => {
    const asked: string[][] = [];
    const out = await runAll(
      targets.slice(0, 1),
      [],
      async () => ratio,
      async (_t, selectors) => {
        asked.push(selectors);
        return { 'img.thumb': ['cover', 'cover'], 'img.stretched': ['fill'] };
      },
    );
    expect(asked).toEqual([['img.thumb', 'img.stretched']]);
    expect(out.errors.map((e) => e.element)).toEqual(['img.stretched']);
    expect(out.warnings).toEqual([
      expect.objectContaining({
        element: 'img.thumb',
        severity: 'warning',
        detail: expect.stringContaining('not distorted: object-fit cover crops it'),
      }),
    ]);
  });
});

describe('keepsRatio', () => {
  const issue = { type: 'aspect-ratio', severity: 'error', element: 'img', detail: '' };
  it('accepts cover, contain and scale-down on every match', () => {
    expect(keepsRatio(issue, { img: ['cover', 'contain', 'scale-down'] })).toBe(true);
  });
  it('rejects a stretched match, a missing element and other rules', () => {
    expect(keepsRatio(issue, { img: ['cover', 'fill'] })).toBe(false);
    expect(keepsRatio(issue, { img: [] })).toBe(false);
    expect(keepsRatio(issue, {})).toBe(false);
    expect(keepsRatio({ ...issue, type: 'containment' }, { img: ['cover'] })).toBe(false);
  });
});

describe('allTargets', () => {
  it('pairs every route variant with desktop and phone', () => {
    const t = allTargets();
    expect(t).toHaveLength(routeVariants().length * 2);
    expect(t).toHaveLength(104);
    expect(t[0]).toEqual({ route: '/feed', width: 1280, height: 800 });
    expect(t[1]).toEqual({ route: '/feed', width: 390, height: 844 });
  });
});

describe('parseBaseline with an empty file', () => {
  it('has no known errors', () => {
    expect(parseBaseline('')).toEqual([]);
  });
});
