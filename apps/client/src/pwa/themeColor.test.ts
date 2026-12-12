import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { GROUND, syncThemeColor } from './themeColor';

const tokensCss = readFileSync(
  resolve(__dirname, '../../../../packages/ui/src/tokens/tokens.css'),
  'utf8',
);
const chosen = () =>
  document.head.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"][data-nr-mode]');

afterEach(() => chosen().forEach((m) => m.remove()));

describe('window colour (spec 053 FR-004)', () => {
  it("matches the design system's ground colour for every mode", () => {
    for (const mode of ['light', 'dark', 'eink'] as const) {
      const token = new RegExp(
        `:root\\[data-mode='${mode}'\\] \\{\\s*--nr-color-ground: (#[0-9a-f]+);`,
        'i',
      ).exec(tokensCss)?.[1];
      expect(GROUND[mode]).toBe(token?.toLowerCase());
    }
  });

  it('sets one meta for the chosen mode and updates it when the mode changes', () => {
    syncThemeColor(document, 'dark');
    syncThemeColor(document, 'eink');
    expect(chosen()).toHaveLength(1);
    expect(chosen()[0]?.content).toBe('#ffffff');
    expect(chosen()[0]?.getAttribute('data-nr-mode')).toBe('eink');
  });

  it('removes it when the device scheme applies again', () => {
    syncThemeColor(document, 'light');
    syncThemeColor(document, null);
    expect(chosen()).toHaveLength(0);
    syncThemeColor(document, null);
    expect(chosen()).toHaveLength(0);
  });
});
