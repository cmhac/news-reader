import { describe, expect, it } from 'vitest';
import {
  BUNDLE_BUDGET_BYTES,
  CLIP_BUDGET_BYTES,
  ENCODE_STEPS,
  buildManifest,
  clipName,
  clipStorage,
  clipUrl,
  fitBudget,
  planClips,
  renderIndexHtml,
} from '../src/record-ui.js';

const MIB = 1024 * 1024;

describe('planClips', () => {
  it('records each route at desktop and phone in light, dark and e-ink', () => {
    const clips = planClips(['/feed', '/settings']);
    expect(clips).toHaveLength(2 * 3 * 2);
    expect(clips[0]).toEqual({ route: '/feed', width: 1280, height: 800, mode: 'light' });
    for (const mode of ['light', 'dark', 'eink'])
      for (const width of [1280, 390])
        expect(clips.filter((c) => c.mode === mode && c.width === width)).toHaveLength(2);
  });
});

describe('clipStorage', () => {
  it('starts an E-reader clip on a device that already switched', () => {
    expect(clipStorage({ mode: 'eink' }).origins).toEqual([
      { origin: 'http://localhost:5173', localStorage: [{ name: 'nr.ereader', value: 'on' }] },
    ]);
  });

  it('starts other clips on a device that remembers nothing', () => {
    expect(clipStorage({ mode: 'light' }).origins).toEqual([]);
  });
});

describe('clipUrl', () => {
  it('always names the mode, so the device setting never decides', () => {
    expect(clipUrl({ route: '/feed', width: 390, height: 844, mode: 'dark' })).toBe(
      'http://localhost:5173/feed?mode=dark',
    );
    expect(clipUrl({ route: '/feed?source=a', width: 390, height: 844, mode: 'light' })).toBe(
      'http://localhost:5173/feed?source=a&mode=light',
    );
    expect(clipUrl({ route: '/feed', width: 390, height: 844, mode: 'eink' })).toBe(
      'http://localhost:5173/feed?ereader=1',
    );
  });
});

describe('clipName', () => {
  it('is stable and file safe', () => {
    expect(clipName({ route: '/article/1', width: 390, height: 844, mode: 'eink' })).toBe(
      'article-1-390-eink',
    );
  });

  it('names the front page "home" and drops leading dashes (spec 026)', () => {
    expect(clipName({ route: '/', width: 1280, height: 800, mode: 'dark' })).toBe('home-1280-dark');
    expect(clipName({ route: '/__ui/sign-in', width: 390, height: 844, mode: 'light' })).toBe(
      'ui-sign-in-390-light',
    );
  });
});

describe('buildManifest', () => {
  it('names the commit and holds one file per clip, with no parts', () => {
    const m = buildManifest('abc', [
      { name: 'feed-390-light', route: '/feed', width: 390, mode: 'light', file: 'a.mp4' },
    ]);
    expect(m).toEqual({
      commit: 'abc',
      clips: [{ file: 'a.mp4', route: '/feed', width: 390, mode: 'light' }],
    });
    expect(m.artifactLink).toBeUndefined();
  });
});

describe('renderIndexHtml', () => {
  const m = buildManifest('0123456789abcdef0123456789abcdef01234567', [
    { name: 'a', route: '/feed', width: 390, mode: 'light', file: 'feed-390-light.mp4' },
    { name: 'b', route: '/feed', width: 1280, mode: 'eink', file: 'feed-1280-eink.mp4' },
    { name: 'c', route: '/a<b>', width: 390, mode: 'light', file: 'a-b-390-light.mp4' },
  ]);
  const html = renderIndexHtml(m, '2026-12-08');
  it('has one video per clip with relative paths and a caption', () => {
    expect(html.match(/<video /g)).toHaveLength(3);
    expect(html).toContain('src="feed-390-light.mp4"');
    expect(html).toContain('/feed');
    expect(html).toContain('eink');
    expect(html).toContain('1280');
  });
  it('names the full commit and the date', () => {
    expect(html).toContain('0123456789abcdef0123456789abcdef01234567');
    expect(html).toContain('2026-12-08');
  });
  it('escapes routes and loads nothing from the network', () => {
    expect(html).toContain('/a&lt;b&gt;');
    expect(html).not.toContain('/a<b>');
    expect(html).not.toMatch(/<script|https?:\/\//);
  });
});

describe('fitBudget', () => {
  const noEncode = () => {
    throw new Error('should not re-encode');
  };
  it('leaves clips alone when under budget', () => {
    const r = fitBudget({ 'a.mp4': 5 * MIB, 'b.mp4': 6 * MIB }, noEncode);
    expect(r).toMatchObject({ ok: true, actions: [], tooBig: [] });
  });
  it('re-encodes the largest clip first, one step at a time, and reports each step', () => {
    const sizes = { 'a.mp4': 30 * MIB, 'b.mp4': 10 * MIB };
    const calls: string[] = [];
    const r = fitBudget(sizes, (file, step) => {
      calls.push(`${file}:${step.crf}`);
      return step.crf === ENCODE_STEPS[0]!.crf ? 20 * MIB : 8 * MIB;
    });
    expect(calls[0]).toBe(`a.mp4:${ENCODE_STEPS[0]!.crf}`);
    expect(r.ok).toBe(true);
    expect(r.actions.length).toBeGreaterThan(0);
    expect(r.actions[0]).toContain('a.mp4');
    expect(r.sizes['a.mp4']!).toBeLessThanOrEqual(CLIP_BUDGET_BYTES);
  });
  it('trims the total, not only single clips', () => {
    const sizes: Record<string, number> = {};
    for (let i = 0; i < 6; i++) sizes[`c${i}.mp4`] = 12 * MIB;
    const r = fitBudget(sizes, () => 5 * MIB);
    expect(r.ok).toBe(true);
    const total = Object.values(r.sizes).reduce((a, b) => a + b, 0);
    expect(total).toBeLessThanOrEqual(BUNDLE_BUDGET_BYTES);
  });
  it('fails naming the clips when no step is left, and never splits', () => {
    const r = fitBudget({ 'a.mp4': 40 * MIB, 'b.mp4': 1 * MIB }, () => 40 * MIB);
    expect(r.ok).toBe(false);
    expect(r.tooBig).toEqual(['a.mp4']);
    expect(r.actions).toHaveLength(ENCODE_STEPS.length);
    expect(Object.keys(r.sizes)).toEqual(['a.mp4', 'b.mp4']);
  });
  it('names the largest clips when only the total is too big', () => {
    const sizes: Record<string, number> = {};
    for (let i = 0; i < 4; i++) sizes[`c${i}.mp4`] = 20 * MIB;
    const r = fitBudget(sizes, (_f, _s) => 20 * MIB);
    expect(r.ok).toBe(false);
    expect(r.tooBig.length).toBeGreaterThan(0);
  });
});
