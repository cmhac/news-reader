import { describe, expect, it } from 'vitest';
import { clipsAtOnce, parseArgs, USAGE } from '../src/recording-options.js';
import { KEY_ROUTES } from '../src/routes.js';

describe('parseArgs (spec 129)', () => {
  it('records nothing until a flow is named, and says how', () => {
    expect(parseArgs([])).toEqual({ error: USAGE });
    expect(parseArgs(['--real-time'])).toEqual({ error: USAGE });
    for (const word of ['pnpm record:ui', '--real-time', '--all', 'recording-scripts.ts'])
      expect(USAGE).toContain(word);
  });
  it('is stepped unless real time is asked for', () => {
    expect(parseArgs(['/feed'])).toEqual({ routes: ['/feed'], pace: 'stepped' });
    expect(parseArgs(['/feed', '--real-time'])).toEqual({ routes: ['/feed'], pace: 'real-time' });
  });
  it('records a flow named twice once', () => {
    expect(parseArgs(['/feed', '/saved', '/feed'])).toMatchObject({ routes: ['/feed', '/saved'] });
  });
  it('records every key screen only with --all', () => {
    expect(parseArgs(['--all'])).toEqual({ routes: [...KEY_ROUTES], pace: 'stepped' });
  });
  it('refuses an unknown option, a route without a slash and a flow with no script', () => {
    expect(parseArgs(['/feed', '--fast'])).toEqual({
      error: expect.stringContaining('Unknown option --fast'),
    });
    expect(parseArgs(['feed'])).toEqual({ error: expect.stringContaining('"feed"') });
    expect(parseArgs(['/feed?rec=nope'])).toEqual({
      error: expect.stringContaining('No script for /feed?rec=nope'),
    });
  });
});

describe('clipsAtOnce', () => {
  it('films fewer at once on a smaller machine', () => {
    expect([1, 2, 4, 16].map((n) => clipsAtOnce('stepped', n))).toEqual([1, 2, 4, 8]);
    expect([1, 2, 4, 16].map((n) => clipsAtOnce('real-time', n))).toEqual([1, 3, 6, 6]);
  });
});
