import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  BundleError,
  FORMAT,
  parseBundle,
  score,
  type Tree,
  treeValue,
} from '../src/classifier/evaluate.ts';
import {
  charWbNgrams,
  type Email,
  shape,
  vector,
  wordNgrams,
  words,
} from '../src/classifier/featurize.ts';

const FIXTURES = fileURLToPath(
  new URL('../../../services/gmail/newsletter-model/tests/fixtures/', import.meta.url),
);
const tiny = JSON.parse(readFileSync(`${FIXTURES}tiny-bundle.json`, 'utf8')) as Record<
  string,
  unknown
>;
const parity = JSON.parse(readFileSync(`${FIXTURES}parity.json`, 'utf8')) as {
  cases: { email: Email; vector: Record<string, number>; score: number }[];
  tokens: { text: string; name: string[]; domain: string[]; words: string[]; shape: number[] }[];
};
const clone = (): Record<string, unknown> => structuredClone(tiny);

describe('newsletter model featurizer (parity with Python)', () => {
  it('tokenises the edge-case texts exactly like Python', () => {
    for (const t of parity.tokens) {
      expect(charWbNgrams(t.text, 2, 4)).toEqual(t.name);
      expect(charWbNgrams(t.text, 3, 5)).toEqual(t.domain);
      expect(wordNgrams(t.text)).toEqual(t.words);
      expect(
        shape({
          display_name: t.text,
          address: `${t.text}@${t.text}.example`,
          subject: t.text,
          snippet: t.text,
          body: t.text,
        }),
      ).toEqual(t.shape);
    }
  });

  it('builds the same vectors and scores as Python for every fixture email', () => {
    const bundle = parseBundle(tiny);
    expect(parity.cases.length).toBeGreaterThan(20);
    for (const c of parity.cases) {
      const v = vector(bundle.blocks, c.email);
      expect([...v.keys()].sort((a, b) => a - b).map(String)).toEqual(
        Object.keys(c.vector).sort((a, b) => Number(a) - Number(b)),
      );
      for (const [k, value] of v) expect(value).toBeCloseTo(c.vector[String(k)] as number, 12);
      expect(score(bundle, c.email).score).toBeCloseTo(c.score, 12);
    }
  });

  it('handles missing text fields and addresses without @', () => {
    expect(shape({ display_name: 'x', address: 'plain' })[4]).toBe(0);
    expect(words('  a  b ')).toEqual(['a', 'b']);
  });
});

describe('newsletter model evaluator', () => {
  const base: Tree = {
    feature: [0],
    threshold: [0.5],
    left: [-1],
    right: [-2],
    default_left: [1],
    missing: [0],
    leaf: [1, 2],
  };
  const t = (over: Partial<Tree>): Tree => ({ ...base, ...over });

  it('walks trees with LightGBM missing-value rules', () => {
    expect(treeValue(base, new Map())).toBe(1);
    expect(treeValue(base, new Map([[0, 0.7]]))).toBe(2);
    expect(treeValue(t({ missing: [1], default_left: [0] }), new Map())).toBe(2);
    expect(treeValue(t({ missing: [1] }), new Map([[0, 0.7]]))).toBe(2);
    expect(treeValue(t({ missing: [1], threshold: [-1] }), new Map())).toBe(1);
    expect(treeValue(t({ missing: [2], default_left: [0] }), new Map([[0, NaN]]))).toBe(2);
    expect(treeValue(t({ missing: [2] }), new Map([[0, 0]]))).toBe(1);
    expect(treeValue(base, new Map([[0, NaN]]))).toBe(1);
    expect(
      treeValue(
        {
          feature: [],
          threshold: [],
          left: [],
          right: [],
          default_left: [],
          missing: [],
          leaf: [3],
        },
        new Map(),
      ),
    ).toBe(3);
  });

  it('suggests at or above the cut-off', () => {
    const e = { display_name: 'Harbor Weekly', address: 'newsletter@news.example.com' };
    expect(score(parseBundle({ ...clone(), cutoff: 0 }), e).suggest).toBe(true);
    expect(score(parseBundle({ ...clone(), cutoff: 1 }), e).suggest).toBe(false);
  });

  it('defaults the sigmoid to 1', () => {
    const rest = clone();
    delete rest.sigmoid;
    expect(parseBundle(rest).sigmoid).toBe(1);
  });

  it('checks the pinned version', () => {
    expect(parseBundle(tiny, 'test-tiny').version).toBe('test-tiny');
    expect(() => parseBundle(tiny, 'other')).toThrow('wrong version');
  });

  it.each([
    ['not a bundle', null],
    ['not a bundle', { format: 'x' }],
    ['no version', { version: '' }],
    ['bad cut-off', { cutoff: 2 }],
    ['bad cut-off', { cutoff: '1' }],
    ['bad sigmoid', { sigmoid: 0 }],
    ['bad shape', { shape: [] }],
    ['bad blocks', { blocks: 'x' }],
    ['bad blocks', { blocks: [] }],
    ['no trees', { trees: [] }],
    ['no trees', { trees: 'x' }],
  ])('refuses a bundle with %s', (message, change) => {
    const data = change === null ? null : { ...clone(), ...change, format: FORMAT };
    const raw = change !== null && 'format' in change ? change : data;
    expect(() => parseBundle(raw)).toThrow(BundleError);
    expect(() => parseBundle(raw)).toThrow(message);
  });

  it('refuses bad blocks and trees', () => {
    const blocks = clone().blocks as { name: string; terms: unknown[]; idf: unknown[] }[];
    const first = blocks[0] as { name: string; terms: unknown[]; idf: unknown[] };
    for (const bad of [
      { ...first, name: 'other' },
      { ...first, terms: [1] },
      { ...first, idf: first.idf.slice(1) },
      null,
    ]) {
      expect(() => parseBundle({ ...clone(), blocks: [bad, blocks[1], blocks[2]] })).toThrow(
        'bad blocks',
      );
    }
    const tree = (clone().trees as Tree[])[0] as Tree;
    const n = tree.feature.length;
    for (const over of [
      { feature: 'x' },
      { threshold: tree.threshold.slice(1) },
      { left: tree.left.map(() => 0.5) },
      { leaf: tree.leaf.slice(1) },
      { feature: tree.feature.map(() => 10 ** 9) },
      { left: tree.left.map(() => n) },
      { right: tree.right.map(() => -(n + 2)) },
      { missing: tree.missing.map(() => 5) },
    ]) {
      expect(() => parseBundle({ ...clone(), trees: [{ ...tree, ...over }] })).toThrow(
        'tree is invalid',
      );
    }
    expect(() => parseBundle({ ...clone(), trees: [null] })).toThrow('tree is invalid');
  });
});
