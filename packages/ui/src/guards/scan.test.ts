import { describe, expect, it } from 'vitest';
import { findRawValues } from './scan';

describe('findRawValues', () => {
  it('finds hex, rgb and hsl colours', () => {
    expect(findRawValues('a { color: #fff; }')).toEqual([
      { line: 1, text: 'a { color: #fff; }', kind: 'colour' },
    ]);
    expect(findRawValues('x\nb { color: rgb(0 0 0); }')[0]?.line).toBe(2);
    expect(findRawValues('c { color: hsl(10 10% 10%); }')).toHaveLength(1);
  });

  it('finds pixel and rem sizes, including decimals', () => {
    expect(findRawValues('a { padding: 12px; }')[0]?.kind).toBe('size');
    expect(findRawValues('a { gap: 0.5rem; }')[0]?.kind).toBe('size');
  });

  it('allows tokens, zero, percentages, ratios and comments', () => {
    const ok = [
      'a { color: var(--nr-color-ink); padding: var(--nr-space-2); margin: 0; width: 100%; }',
      'a { aspect-ratio: 16 / 10; flex: 1; border: 0; line-height: 1.25; }',
      '/* 12px and #fff in a comment */',
      '// 12px in a line comment',
      ' * #fff in a block comment line',
      'const id = "item-12";',
    ];
    for (const line of ok) expect(findRawValues(line), line).toEqual([]);
  });

  it('reports both kinds on one line', () => {
    expect(findRawValues('a { border: 1px solid #000; }').map((v) => v.kind)).toEqual([
      'colour',
      'size',
    ]);
  });
});
