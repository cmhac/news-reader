import { describe, expect, it } from 'vitest';
import { formatFailure } from '../src/message.js';

describe('formatFailure', () => {
  const msg = formatFailure({
    check: 'Prettier',
    reproduce: 'pnpm exec prettier --check .',
    fix: ['Run pnpm exec prettier --write .', 'Add a regression test if behaviour changed.'],
  });
  it('has all four parts', () => {
    expect(msg).toContain('FAILED: Prettier');
    expect(msg).toContain('Reproduce:\n  pnpm exec prettier --check .');
    expect(msg).toContain('Fix:\n  1. Run pnpm exec prettier --write .');
    expect(msg).toContain('Do not:');
    expect(msg).toContain('--no-verify');
    expect(msg).toContain('stop and ask Chris');
  });
  it('lists the standard prohibitions', () => {
    for (const s of [
      'edit the layout baseline',
      'overflow: hidden',
      'lower a coverage floor',
      'skip, disable',
    ]) {
      expect(msg).toContain(s);
    }
  });
  it('adds check-specific prohibitions', () => {
    const m = formatFailure({ check: 'x', reproduce: 'y', fix: ['z'], doNot: ['do the thing'] });
    expect(m).toContain('do the thing');
  });
  it('refuses an empty reproduce command or fix list', () => {
    expect(() => formatFailure({ check: 'x', reproduce: '', fix: ['z'] })).toThrow(/reproduce/);
    expect(() => formatFailure({ check: 'x', reproduce: 'y', fix: [] })).toThrow(/fix/);
  });
});
