import { describe, expect, it } from 'vitest';
import { applyMode, readMode } from './mode';

describe('mode', () => {
  it('reads eink from the query string', () => {
    expect(readMode('?mode=eink')).toBe('eink');
    expect(readMode('?mode=other')).toBe('default');
    expect(readMode('')).toBe('default');
  });
  it('toggles the eink class on the root', () => {
    const el = document.createElement('div');
    applyMode(el, '?mode=eink');
    expect(el.classList.contains('eink')).toBe(true);
    applyMode(el, '');
    expect(el.classList.contains('eink')).toBe(false);
  });
});
