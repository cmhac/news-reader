import { describe, expect, it } from 'vitest';
import { contrast, hueChroma, luminance, parseHex } from './contrast';
import { ionic, MODES, modes, shared } from './tokens';

const HEX = /#[0-9A-Fa-f]{6}\b/g;
const TYPES = ['news', 'newsletter', 'bluesky'] as const;
const colors = (mode: (typeof MODES)[number]): [string, string][] =>
  Object.entries(modes[mode]).filter(([k]) => k.startsWith('--nr-color-'));

describe('token table', () => {
  it('has the approved light values', () => {
    expect(modes.light).toMatchObject({
      '--nr-color-ground': '#F1F2EE',
      '--nr-color-ink': '#141815',
      '--nr-color-ink2': '#454B46',
      '--nr-color-meta': '#5C645E',
      '--nr-color-line': '#C9CEC8',
    });
  });

  it('has the approved dark values and a true black ground', () => {
    expect(modes.dark).toMatchObject({
      '--nr-color-ground': '#000000',
      '--nr-color-ink': '#F2F2EF',
      '--nr-color-ink2': '#BEBEBA',
      '--nr-color-meta': '#9A9A96',
      '--nr-color-line': '#2A2A2A',
    });
  });

  it('gives every mode the same set of token names', () => {
    const names = (m: (typeof MODES)[number]) => Object.keys(modes[m]).sort();
    expect(names('dark')).toEqual(names('light'));
    expect(names('eink')).toEqual(names('light'));
  });

  it('uses only black and white in e-ink', () => {
    for (const v of Object.values(modes.eink)) {
      for (const hex of v.match(HEX) ?? []) expect(['#000000', '#FFFFFF']).toContain(hex);
    }
  });

  it('keeps the dark ground and neutrals free of blue or purple tint', () => {
    for (const k of ['--nr-color-ground', '--nr-color-line', '--nr-image-fill']) {
      const [r, g, b] = parseHex(modes.dark[k] as string);
      expect(r === g && g === b).toBe(true);
    }
  });

  it('has no app-wide accent colour in any mode (spec 038, FR-001)', () => {
    for (const mode of MODES) expect(modes[mode]).not.toHaveProperty('--nr-color-accent');
  });

  it('keeps warm colour for the newsletter tokens only (spec 038, FR-004)', () => {
    for (const mode of MODES) {
      for (const [name, hex] of colors(mode)) {
        const { hue, chroma } = hueChroma(hex);
        const warm = chroma > 0.15 && hue >= 5 && hue <= 50;
        if (warm) expect(name, `${mode} ${name} ${hex}`).toMatch(/^--nr-color-newsletter/);
      }
    }
  });

  it('has the chosen item-type colours (coral newsletters, cobalt news, sage Bluesky)', () => {
    expect(modes.light).toMatchObject({
      '--nr-color-newsletter': '#E36440',
      '--nr-color-newsletter-text': '#B34F32',
      '--nr-color-news': '#2543B8',
      '--nr-color-news-text': '#2543B8',
      '--nr-color-bluesky': '#52796F',
    });
    expect(modes.dark).toMatchObject({
      '--nr-color-newsletter': '#F96E46',
      '--nr-color-newsletter-text': '#F96E46',
      '--nr-color-news': '#7F9BFF',
      '--nr-color-news-text': '#7F9BFF',
      '--nr-color-bluesky': '#52796F',
    });
    for (const kind of TYPES) {
      for (const suffix of ['', '-text', '-tint']) {
        const want = suffix === '-tint' ? '#FFFFFF' : '#000000';
        expect(modes.eink[`--nr-color-${kind}${suffix}`]).toBe(want);
      }
    }
  });

  it('sets a focus ring width, thicker in e-ink', () => {
    expect(modes.light['--nr-focus-width']).toBe('0.1875rem');
    expect(modes.dark['--nr-focus-width']).toBe('0.1875rem');
    expect(modes.eink['--nr-focus-width']).toBe('0.25rem');
  });

  it('sets e-ink to thicker rules and no motion', () => {
    expect(modes.eink['--nr-motion']).toBe('0s');
    expect(modes.eink['--nr-border-width']).toBe('0.125rem');
    expect(modes.light['--nr-motion']).not.toBe('0s');
  });

  it('sizes space in rem so it follows the reader text size', () => {
    for (const [k, v] of Object.entries(shared)) {
      if (k.startsWith('--nr-space-')) expect(v).toMatch(/rem$/);
    }
  });

  it('scales every type size by --nr-text-scale (spec 097) but not icons, thumbnails or targets', () => {
    const sizes = Object.entries(shared).filter(([k]) => k.startsWith('--nr-text-'));
    expect(sizes.length).toBe(8);
    for (const [, v] of sizes)
      expect(v).toMatch(/^calc\([0-9.]+rem \* var\(--nr-text-scale, 1\)\)$/);
    for (const k of [
      '--nr-icon',
      '--nr-icon-sidebar',
      '--nr-thumb',
      '--nr-target',
      '--nr-space-4',
    ]) {
      expect(shared[k]).toMatch(/^[0-9.]+rem$/);
    }
  });

  it('maps Ionic variables onto tokens', () => {
    for (const v of Object.values(ionic)) expect(v).toMatch(/^var\(--nr-/);
  });
});

describe('contrast', () => {
  const need: Record<string, number> = {
    '--nr-color-ink': 15,
    '--nr-color-ink2': 7.9,
    '--nr-color-meta': 5.4,
  };

  it('meets the mockup ratios on the light ground', () => {
    for (const [k, min] of Object.entries(need)) {
      expect(
        contrast(modes.light[k] as string, modes.light['--nr-color-ground'] as string),
      ).toBeGreaterThanOrEqual(min);
    }
  });

  it('meets AA on the black ground', () => {
    for (const k of Object.keys(need)) {
      expect(contrast(modes.dark[k] as string, '#000000')).toBeGreaterThanOrEqual(7.4);
    }
  });

  it('gives type bars 3:1, type text 4.5:1 and ink on tints 4.5:1 in every mode', () => {
    for (const mode of MODES) {
      const ground = modes[mode]['--nr-color-ground'] as string;
      const ink = modes[mode]['--nr-color-ink'] as string;
      for (const kind of TYPES) {
        const bar = modes[mode][`--nr-color-${kind}`] as string;
        const text = modes[mode][`--nr-color-${kind}-text`] as string;
        const tint = modes[mode][`--nr-color-${kind}-tint`] as string;
        expect(contrast(bar, ground), `${mode} ${kind} bar`).toBeGreaterThanOrEqual(3);
        expect(contrast(text, ground), `${mode} ${kind} text`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(ink, tint), `${mode} ${kind} tint`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('is 21:1 for everything in e-ink', () => {
    for (const k of Object.keys(need)) {
      expect(contrast(modes.eink[k] as string, modes.eink['--nr-color-ground'] as string)).toBe(21);
    }
  });

  it('exempts the line colour, which only draws decorative rules', () => {
    expect(
      contrast(
        modes.light['--nr-color-line'] as string,
        modes.light['--nr-color-ground'] as string,
      ),
    ).toBeLessThan(3);
  });

  it('computes luminance and ratios correctly', () => {
    expect(luminance('#FFFFFF')).toBeCloseTo(1);
    expect(luminance('#000000')).toBe(0);
    expect(contrast('#000000', '#FFFFFF')).toBe(21);
    expect(() => parseHex('red')).toThrow('Not a 6-digit hex colour');
  });

  it('reports hue and chroma', () => {
    expect(hueChroma('#808080')).toEqual({ hue: 0, chroma: 0 });
    expect(hueChroma('#FF0000').hue).toBe(0);
    expect(hueChroma('#00FF00').hue).toBe(120);
    expect(hueChroma('#0000FF').hue).toBe(240);
    expect(hueChroma('#FF8800').hue).toBeCloseTo(32, 0);
    expect(hueChroma('#FF0080').hue).toBeGreaterThan(300);
  });
});
