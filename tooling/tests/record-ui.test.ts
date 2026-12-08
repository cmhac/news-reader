import { describe, expect, it } from 'vitest';
import {
  buildManifest,
  clipName,
  partsNeeded,
  planClips,
  segmentSeconds,
  UPLOAD_CAP_BYTES,
} from '../src/record-ui.js';

describe('planClips', () => {
  it('records each route at desktop and phone, and e-ink variants', () => {
    const clips = planClips(['/feed', '/settings']);
    expect(clips).toHaveLength(2 * 2 * 2);
    expect(clips[0]).toEqual({ route: '/feed', width: 1280, height: 800, mode: 'default' });
    expect(clips.some((c) => c.mode === 'eink' && c.width === 390)).toBe(true);
  });
});

describe('clipName', () => {
  it('is stable and file safe', () => {
    expect(clipName({ route: '/article/1', width: 390, height: 844, mode: 'eink' })).toBe(
      'article-1-390-eink',
    );
  });
});

describe('partsNeeded', () => {
  it('is 1 under the cap and splits above it', () => {
    expect(partsNeeded(1000)).toBe(1);
    expect(partsNeeded(UPLOAD_CAP_BYTES)).toBe(1);
    expect(partsNeeded(UPLOAD_CAP_BYTES + 1)).toBe(2);
    expect(partsNeeded(UPLOAD_CAP_BYTES * 2.5)).toBe(3);
  });
});

describe('segmentSeconds', () => {
  it('divides the duration with a little slack', () => {
    expect(segmentSeconds(60, 3)).toBeGreaterThanOrEqual(20);
    expect(segmentSeconds(60, 1)).toBeGreaterThanOrEqual(60);
  });
});

describe('buildManifest', () => {
  it('names the commit and numbers the parts', () => {
    const m = buildManifest('abc', [
      {
        name: 'feed-390-default',
        route: '/feed',
        width: 390,
        mode: 'default',
        files: ['a.mp4', 'a-2.mp4'],
      },
    ]);
    expect(m.commit).toBe('abc');
    expect(m.clips.map((c) => c.part)).toEqual([1, 2]);
    expect(m.clips[0]).toMatchObject({
      file: 'a.mp4',
      route: '/feed',
      width: 390,
      mode: 'default',
    });
  });
});
