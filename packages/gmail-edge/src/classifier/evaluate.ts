/**
 * Read a newsletter sender model bundle and score one email (spec 095, contracts/model-bundle.md):
 * the TypeScript twin of `news_reader_newsletter_model.evaluate`. No ML library: each tree is
 * walked the way LightGBM's `NumericalDecision` does, the leaves are summed and the sigmoid applied.
 */

import { type Block, type Email, SHAPE_NAMES, vector } from './featurize.ts';

export const FORMAT = 'newsletter-sender-bundle/1';
const ZERO = 1e-35; // LightGBM kZeroThreshold
const BLOCK_NAMES = ['name', 'domain', 'text'];

export interface Tree {
  feature: number[];
  threshold: number[];
  left: number[];
  right: number[];
  default_left: number[];
  missing: number[];
  leaf: number[];
}

export interface Bundle {
  version: string;
  cutoff: number;
  sigmoid: number;
  blocks: Block[];
  trees: Tree[];
}

export class BundleError extends Error {}

export function treeValue(tree: Tree, x: Map<number, number>): number {
  if (tree.feature.length === 0) return tree.leaf[0] as number;
  let node = 0;
  while (node >= 0) {
    let v = x.get(tree.feature[node] as number) ?? 0;
    const kind = tree.missing[node];
    if (Number.isNaN(v) && kind !== 2) v = 0;
    if ((kind === 1 && Math.abs(v) <= ZERO) || (kind === 2 && Number.isNaN(v))) {
      node = (tree.default_left[node] ? tree.left[node] : tree.right[node]) as number;
    } else {
      node = (v <= (tree.threshold[node] as number) ? tree.left[node] : tree.right[node]) as number;
    }
  }
  return tree.leaf[~node] as number;
}

export interface Score {
  score: number;
  suggest: boolean;
}

export function score(bundle: Bundle, email: Email): Score {
  const x = vector(bundle.blocks, email);
  let raw = 0;
  for (const tree of bundle.trees) raw += treeValue(tree, x);
  const p = 1 / (1 + Math.exp(-bundle.sigmoid * raw));
  return { score: p, suggest: p >= bundle.cutoff };
}

const isNumbers = (v: unknown, n?: number): v is number[] =>
  Array.isArray(v) && v.every((i) => typeof i === 'number') && (n === undefined || v.length === n);
const isInts = (v: unknown, n?: number): v is number[] =>
  isNumbers(v, n) && v.every((i) => Number.isInteger(i));

function parseTree(raw: unknown, width: number): Tree {
  const t = (raw ?? {}) as Record<string, unknown>;
  const n = Array.isArray(t.feature) ? t.feature.length : -1;
  if (
    !isInts(t.feature) ||
    !isNumbers(t.threshold, n) ||
    !isInts(t.left, n) ||
    !isInts(t.right, n) ||
    !isInts(t.default_left, n) ||
    !isInts(t.missing, n) ||
    !isNumbers(t.leaf, n + 1)
  )
    throw new BundleError('tree is invalid');
  const children = [...t.left, ...t.right];
  if (
    t.feature.some((f) => f < 0 || f >= width) ||
    children.some((c) => c >= n || ~c >= n + 1) ||
    t.missing.some((m) => m < 0 || m > 2)
  )
    throw new BundleError('tree is invalid');
  return t as unknown as Tree;
}

/** Validate parsed JSON as a bundle; with `expected`, refuse any other version. */
export function parseBundle(data: unknown, expected?: string): Bundle {
  const d = (data ?? {}) as Record<string, unknown>;
  if (typeof data !== 'object' || d.format !== FORMAT) throw new BundleError('not a bundle');
  if (typeof d.version !== 'string' || d.version === '') throw new BundleError('no version');
  if (expected !== undefined && d.version !== expected) throw new BundleError('wrong version');
  const cutoff = d.cutoff;
  if (typeof cutoff !== 'number' || cutoff < 0 || cutoff > 1) throw new BundleError('bad cut-off');
  const sigmoid = d.sigmoid ?? 1;
  if (typeof sigmoid !== 'number' || sigmoid <= 0) throw new BundleError('bad sigmoid');
  if (JSON.stringify(d.shape) !== JSON.stringify(SHAPE_NAMES)) throw new BundleError('bad shape');
  const blocks = d.blocks as Block[];
  if (
    !Array.isArray(blocks) ||
    blocks.length !== 3 ||
    blocks.some(
      (b, i) =>
        b?.name !== BLOCK_NAMES[i] ||
        !Array.isArray(b.terms) ||
        !b.terms.every((t) => typeof t === 'string') ||
        !isNumbers(b.idf, b.terms.length),
    )
  )
    throw new BundleError('bad blocks');
  const width = SHAPE_NAMES.length + blocks.reduce((n, b) => n + b.terms.length, 0);
  if (!Array.isArray(d.trees) || d.trees.length === 0) throw new BundleError('no trees');
  const trees = d.trees.map((t) => parseTree(t, width));
  return { version: d.version, cutoff, sigmoid, blocks, trees };
}
