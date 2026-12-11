import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Spec 034, issue #62: the app declares its color scheme per display mode, so browsers and the
// shells draw their own scroll bars and tracks dark in dark mode (no white track on true black).
const css = readFileSync(resolve(__dirname, 'app.css'), 'utf8');
const flat = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ');

describe('color scheme per display mode', () => {
  it('is light by default, for light and for e-ink', () => {
    expect(flat).toMatch(/:root \{ color-scheme: light; \}/);
  });

  it('is dark when dark mode is chosen', () => {
    expect(flat).toMatch(/:root\[data-mode='dark'\] \{ color-scheme: dark; \}/);
  });

  it('is dark under "match device" on a dark device, like the tokens', () => {
    expect(flat).toMatch(
      /@media \(prefers-color-scheme: dark\) \{ :root:not\(\[data-mode\]\) \{ color-scheme: dark; \} \}/,
    );
  });

  it('never hides scroll bars or overflow to do it', () => {
    expect(flat).not.toMatch(/scrollbar-width: none|::-webkit-scrollbar|scrollbar-color/);
  });
});
