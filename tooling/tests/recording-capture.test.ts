import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  browsersFolder,
  encodeArgs,
  ffmpegBuild,
  frameList,
  linkSystemFfmpeg,
  steppedPage,
  type SteppedSource,
} from '../src/recording-capture.js';

/** A fake page: `answers` are what the page says to each question, oldest first, then 0. */
function fakePage(answers: number[] = []) {
  const calls: string[] = [];
  const page: SteppedSource = {
    clock: { runFor: async (ms) => void calls.push(`run ${ms}`) },
    evaluate: async (code) => {
      calls.push(code.includes('getAnimations') ? 'finish' : 'scroll');
      return answers.shift() ?? 0;
    },
    screenshot: async (o) => void calls.push(`shot ${o.path}`),
    getByRole: () => {
      throw new Error('not used');
    },
    getByText: () => {
      throw new Error('not used');
    },
    waitForTimeout: async () => void calls.push('real wait'),
    keyboard: { press: async (k) => void calls.push(`key ${k}`) },
    mouse: {
      wheel: async () => undefined,
      move: async () => undefined,
      down: async () => undefined,
      up: async () => undefined,
    },
    goBack: async () => undefined,
  };
  return { page, calls };
}
const options = { framePath: (n: number) => `f${n}.jpg`, pending: () => 0, sleep: async () => {} };

describe('steppedPage (spec 129)', () => {
  it('turns each wait into one picture held for that long, without waiting', async () => {
    const { page, calls } = fakePage();
    const s = steppedPage(page, options);
    await s.page.waitForTimeout(1400);
    await s.page.waitForTimeout(500);
    expect(s.frames).toEqual([
      { file: 'f0.jpg', seconds: 1.4 },
      { file: 'f1.jpg', seconds: 0.5 },
    ]);
    expect(calls.slice(0, 5)).toEqual(['run 1400', 'finish', 'scroll', 'scroll', 'shot f0.jpg']);
    expect(calls).not.toContain('real wait');
  });
  it('lets a wait of minutes pass, but holds its picture for 5 seconds', async () => {
    const { page, calls } = fakePage();
    const s = steppedPage(page, options);
    await s.page.waitForTimeout(123_000);
    expect(calls[0]).toBe('run 123000');
    expect(s.frames).toEqual([{ file: 'f0.jpg', seconds: 5 }]);
  });
  it('passes every other action on to the real page', async () => {
    const { page, calls } = fakePage();
    // Playwright's own methods need the real page as `this`.
    page.goBack = async function (this: unknown) {
      calls.push(this === page ? 'back' : 'lost');
    };
    const stepped = steppedPage(page, options).page;
    await stepped.keyboard.press('End');
    await stepped.goBack();
    expect(calls).toEqual(['key End', 'back']);
  });
  it('finishes animations that start when others end, and waits for scrolling to stop', async () => {
    const { page, calls } = fakePage([2, 1, 0, 100, 300, 300]);
    await steppedPage(page, options).page.waitForTimeout(1000);
    expect(calls).toEqual([
      'run 1000',
      ...Array(3).fill('finish'),
      ...Array(3).fill('scroll'),
      'shot f0.jpg',
    ]);
  });
  it('waits for requests, but not for one that never ends', async () => {
    let left = 3;
    let slept = 0;
    const sleep = async () => void slept++;
    await steppedPage(fakePage().page, {
      ...options,
      pending: () => left--,
      sleep,
    }).page.waitForTimeout(100);
    const short = slept;
    slept = 0;
    await steppedPage(fakePage().page, {
      ...options,
      pending: () => 1,
      sleep,
    }).page.waitForTimeout(100);
    expect(short).toBeGreaterThanOrEqual(3);
    expect(slept).toBeGreaterThan(short);
    expect(slept).toBeLessThan(100);
  });
});

describe('frameList', () => {
  it('holds each picture and names the last one again, as ffmpeg needs', () => {
    expect(
      frameList([
        { file: '/a/0.jpg', seconds: 1.5 },
        { file: '/a/1.jpg', seconds: 0.8 },
      ]),
    ).toBe("file '/a/0.jpg'\nduration 1.5\nfile '/a/1.jpg'\nduration 0.8\nfile '/a/1.jpg'\n");
  });
});

describe('encodeArgs', () => {
  it('reads a list of pictures or a video, at the asked quality', () => {
    const stepped = encodeArgs('a.txt', 'a.mp4', { crf: 28 }).join(' ');
    expect(stepped).toContain('-f concat -safe 0 -i a.txt');
    expect(stepped).toContain('fps=10');
    expect(stepped).toContain('-crf 28');
    const video = encodeArgs('a.webm', 'a.mp4', { crf: 44, fps: 15 }).join(' ');
    expect(video).toContain('-i a.webm');
    expect(video).toContain('fps=15');
    expect(video).not.toContain('concat');
    expect(encodeArgs('a.webm', 'a.mp4', { crf: 28 }).join(' ')).not.toContain('fps=');
  });
});

describe('the video tool Playwright wants', () => {
  it('knows the build from the installed Playwright', () => {
    expect(ffmpegBuild('linux')).toMatch(/^ffmpeg-\d+\/ffmpeg-linux$/);
    expect(ffmpegBuild('darwin')).toMatch(/^ffmpeg-\d+\/ffmpeg-mac$/);
  });
  it('finds the browsers folder', () => {
    expect(browsersFolder({ PLAYWRIGHT_BROWSERS_PATH: '/b' }, 'linux', '/h')).toBe('/b');
    expect(browsersFolder({}, 'linux', '/h')).toBe('/h/.cache/ms-playwright');
    expect(browsersFolder({}, 'darwin', '/h')).toBe('/h/Library/Caches/ms-playwright');
  });
  it('links the system ffmpeg in when the build is missing, and nothing when it is there', () => {
    const from = mkdtempSync(join(tmpdir(), 'browsers-'));
    mkdirSync(join(from, 'chromium-1'));
    writeFileSync(join(from, 'chromium-1/chrome'), 'browser');
    writeFileSync(join(from, 'system-ffmpeg'), 'tool');
    // A half-finished install leaves the folder without the tool.
    mkdirSync(join(from, 'ffmpeg-9'));
    const made = linkSystemFfmpeg(from, 'ffmpeg-9/ffmpeg-linux', join(from, 'system-ffmpeg'));
    expect(readFileSync(join(made!, 'ffmpeg-9/ffmpeg-linux'), 'utf8')).toBe('tool');
    expect(readFileSync(join(made!, 'chromium-1/chrome'), 'utf8')).toBe('browser');
    rmSync(made!, { recursive: true });
    expect(existsSync(join(from, 'chromium-1/chrome'))).toBe(true);

    writeFileSync(join(from, 'ffmpeg-9/ffmpeg-linux'), 'own');
    expect(linkSystemFfmpeg(from, 'ffmpeg-9/ffmpeg-linux', '/x')).toBeUndefined();
  });
  it('works before any browser was installed', () => {
    const made = linkSystemFfmpeg('/nowhere/at/all', 'ffmpeg-9/ffmpeg-linux', '/bin/sh');
    expect(existsSync(join(made!, 'ffmpeg-9/ffmpeg-linux'))).toBe(true);
    rmSync(made!, { recursive: true });
  });
});
