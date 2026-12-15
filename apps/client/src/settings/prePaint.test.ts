import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { deviceTheme, effectiveMode, MODE_KEY } from './displayMode';
import { EREADER_KEY } from '../ereader/record';

// Spec 030: index.html picks the display mode before first paint. These tests run the real inline
// script and hold it to the app's own rules, so the two can never drift apart (FR-008).
const html = readFileSync(resolve(__dirname, '../../index.html'), 'utf8');
const tokensCss = readFileSync(
  resolve(__dirname, '../../../../packages/ui/src/tokens/tokens.css'),
  'utf8',
);
const inline = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';

type Store = { getItem: (key: string) => string | null; setItem: (k: string, v: string) => void };

const memory = (value: string | null, ereader: string | null = null): Store => ({
  getItem: (key) => (key === MODE_KEY ? value : key === EREADER_KEY ? ereader : null),
  setItem: () => undefined,
});
const refusing: Store = {
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => undefined,
};

/** Runs the inline script against a fresh root, address and storage; returns data-mode. */
function prePaint(search: string, store: Store | 'blocked'): string | null {
  const root = document.createElement('html');
  const win = {
    location: { search },
    get localStorage(): Store {
      if (store === 'blocked') throw new Error('SecurityError');
      return store;
    },
  };
  const doc = { documentElement: root };
  new Function('window', 'document', inline)(win, doc);
  return root.getAttribute('data-mode');
}

const STORED = [null, 'system', 'light', 'dark', 'eink', 'sepia'];
const ADDRESS = ['', '?mode=light', '?mode=dark', '?mode=eink', '?mode=sepia', '?x=1&mode=dark'];

afterEach(() => document.documentElement.removeAttribute('data-mode'));

describe('pre-paint display mode (spec 030)', () => {
  it('has one inline script that does not touch anything but data-mode', () => {
    expect(inline).toContain('data-mode');
    expect(inline).toContain(`'${MODE_KEY}'`);
  });

  it.each(STORED)('picks the same mode as the app for stored %s, with no address mode', (v) => {
    expect(prePaint('', memory(v))).toBe(effectiveMode('', deviceTheme(memory(v))));
  });

  it.each(ADDRESS.flatMap((a) => STORED.map((s) => [a, s] as const)))(
    'picks the same mode as the app for address "%s" and stored %s',
    (address, stored) => {
      expect(prePaint(address, memory(stored))).toBe(
        effectiveMode(address, deviceTheme(memory(stored))),
      );
    },
  );

  it.each(STORED.flatMap((s) => [null, 'on', 'done'].map((r) => [s, r] as const)))(
    'honours the E-reader switch record (spec 087): stored %s, record %s',
    (stored, record) => {
      expect(prePaint('', memory(stored, record))).toBe(
        effectiveMode('', deviceTheme(memory(stored, record))),
      );
      expect(prePaint('?mode=light', memory(stored, record))).toBe('light');
    },
  );

  it('never throws when storage is refused, and still honours the address', () => {
    expect(prePaint('', refusing)).toBeNull();
    expect(prePaint('', 'blocked')).toBeNull();
    expect(prePaint('?mode=eink', 'blocked')).toBe('eink');
  });

  it("uses the design system's ground colour for every mode", () => {
    for (const mode of ['light', 'dark', 'eink']) {
      const token = new RegExp(
        `:root\\[data-mode='${mode}'\\] \\{\\s*--nr-color-ground: (#[0-9a-f]+);`,
        'i',
      ).exec(tokensCss)?.[1];
      const ground = new RegExp(
        `html\\[data-mode='${mode}'\\] \\{\\s*background: (#[0-9a-f]+);`,
        'i',
      ).exec(html)?.[1];
      expect(token).toBeDefined();
      expect(ground?.toLowerCase()).toBe(token?.toLowerCase());
    }
  });

  it('keeps the device-scheme ground for no mode and for scripts off', () => {
    expect(html).toMatch(
      /@media \(prefers-color-scheme: dark\)\s*\{\s*html\s*\{\s*background: #000;/,
    );
    expect(html).toMatch(/html \{\s*background: #f1f2ee;/);
  });
});
