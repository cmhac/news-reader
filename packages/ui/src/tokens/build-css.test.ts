import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildCss, buildFormattedCss } from './build-css';
import { applyMode, readMode } from './mode';

describe('tokens.css', () => {
  const css = buildCss();

  it('matches the checked-in file (run pnpm --filter @news-reader/ui build:css)', async () => {
    const file = join(process.cwd(), 'src/tokens/tokens.css');
    expect(readFileSync(file, 'utf8')).toBe(await buildFormattedCss(file));
  });

  it('has a block for each mode and follows the device when no mode is set', () => {
    expect(css).toContain('[data-mode="dark"]');
    expect(css).toContain('[data-mode="eink"]');
    expect(css).toContain(':root, :root[data-mode="light"]');
    expect(css).toMatch(/@media \(prefers-color-scheme: dark\) \{\n {2}:root:not\(\[data-mode\]\)/);
  });

  it('turns off transitions and animation in e-ink', () => {
    expect(css).toContain('[data-mode="eink"] * {\n  transition: none !important;');
  });

  it('sets the Ionic variables from tokens', () => {
    expect(css).toContain('--ion-background-color: var(--nr-color-ground);');
  });
});

describe('mode', () => {
  it('reads known modes and treats anything else as the device', () => {
    expect(readMode('?mode=eink')).toBe('eink');
    expect(readMode('?mode=dark')).toBe('dark');
    expect(readMode('?mode=light')).toBe('light');
    expect(readMode('?mode=sepia')).toBeNull();
    expect(readMode('')).toBeNull();
  });

  it('sets and clears data-mode on the root', () => {
    applyMode(document.documentElement, 'eink');
    expect(document.documentElement.getAttribute('data-mode')).toBe('eink');
    applyMode(document.documentElement, null);
    expect(document.documentElement.hasAttribute('data-mode')).toBe(false);
  });
});
