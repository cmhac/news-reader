import { describe, expect, it, vi } from 'vitest';
import {
  TEXT_SIZES,
  LETTER_SIZES_KEY,
  TEXT_SIZE_KEY,
  applyTextScale,
  parseTextSize,
  readLetterSize,
  readTextSize,
  scaleOf,
  writeLetterSize,
  writeTextSize,
} from './textSize';

const store = (initial: Record<string, string> = {}) => {
  const data = { ...initial };
  return {
    data,
    getItem: (k: string) => data[k] ?? null,
    setItem: (k: string, v: string) => {
      data[k] = v;
    },
  };
};

describe('text sizes', () => {
  it('has the four steps from the spec', () => {
    expect(TEXT_SIZES.map((s) => [s.key, s.label, s.scale])).toEqual([
      ['small', 'Small', 0.9],
      ['default', 'Default', 1],
      ['large', 'Large', 1.2],
      ['xlarge', 'Extra large', 1.45],
    ]);
  });

  it('parses a saved value and falls back to default for anything else', () => {
    expect(parseTextSize('large')).toBe('large');
    expect(parseTextSize('huge')).toBe('default');
    expect(parseTextSize('')).toBe('default');
    expect(parseTextSize(null)).toBe('default');
    expect(parseTextSize(undefined)).toBe('default');
  });

  it('reads and writes the device copy', () => {
    const s = store();
    expect(readTextSize(s)).toBe('default');
    writeTextSize(s, 'xlarge');
    expect(s.data[TEXT_SIZE_KEY]).toBe('xlarge');
    expect(readTextSize(s)).toBe('xlarge');
  });

  it('survives storage that is missing or throws', () => {
    expect(readTextSize(null)).toBe('default');
    expect(() => writeTextSize(null, 'large')).not.toThrow();
    const bad = {
      getItem: vi.fn(() => {
        throw new Error('denied');
      }),
      setItem: vi.fn(() => {
        throw new Error('denied');
      }),
    };
    expect(readTextSize(bad)).toBe('default');
    expect(() => writeTextSize(bad, 'large')).not.toThrow();
  });

  it('writes the scale on the page root', () => {
    applyTextScale(document.documentElement, 'large');
    expect(document.documentElement.style.getPropertyValue('--nr-text-scale')).toBe('1.2');
    expect(scaleOf('small')).toBe(0.9);
    expect(scaleOf('bogus' as never)).toBe(1);
    applyTextScale(document.documentElement, 'default');
    expect(document.documentElement.style.getPropertyValue('--nr-text-scale')).toBe('1');
  });
});

describe('newsletter text sizes (spec 114)', () => {
  it('keeps one size per newsletter and drops the default', () => {
    const s = store();
    expect(readLetterSize(s, 'a')).toBe('default');
    expect(writeLetterSize(s, 'a', 'large')).toBe(true);
    writeLetterSize(s, 'b', 'small');
    expect([readLetterSize(s, 'a'), readLetterSize(s, 'b')]).toEqual(['large', 'small']);
    writeLetterSize(s, 'a', 'default');
    expect(JSON.parse(s.data[LETTER_SIZES_KEY] as string)).toEqual({ b: 'small' });
    expect(s.data[TEXT_SIZE_KEY]).toBeUndefined();
  });

  it('reads anything unusable as default', () => {
    for (const raw of ['not json', 'null', '[1]', '"large"', '{"a":"huge"}', '{"a":3}']) {
      expect(readLetterSize(store({ [LETTER_SIZES_KEY]: raw }), 'a')).toBe('default');
    }
    expect(readLetterSize(null, 'a')).toBe('default');
  });

  it('says when the device did not keep the choice', () => {
    expect(writeLetterSize(null, 'a', 'large')).toBe(false);
    const bad = {
      getItem: () => null,
      setItem: () => {
        throw new Error('denied');
      },
    };
    expect(writeLetterSize(bad, 'a', 'large')).toBe(false);
  });
});
