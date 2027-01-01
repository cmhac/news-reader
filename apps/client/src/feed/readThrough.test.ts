import { describe, expect, it } from 'vitest';
import { mostlyFits, seenShare, trackScroll, turnedTo, type Extent } from './readThrough';

const at = (top: number, height = 5000, view = 1000): Extent => ({ top, view, height });

describe('how far through a newsletter the reader is (spec 128)', () => {
  it('counts what has reached the bottom of the screen', () => {
    expect(seenShare(at(0))).toBe(0.2);
    expect(seenShare(at(4000))).toBe(1);
    expect(seenShare({ top: 0, view: 0, height: 0 })).toBe(0);
  });

  it('knows when 80% or more fits on the screen, wherever it is scrolled', () => {
    expect(mostlyFits(at(0, 1250))).toBe(true);
    expect(mostlyFits(at(0, 1251))).toBe(false);
    expect(mostlyFits(at(251, 1251))).toBe(false);
    expect(mostlyFits({ top: 0, view: 0, height: 0 })).toBe(false);
  });

  it('finishes on the page that completes half', () => {
    expect(turnedTo(3, 10)).toEqual({ started: true, finished: false });
    expect(turnedTo(4, 10)).toEqual({ started: true, finished: true });
    expect(turnedTo(2, 5).finished).toBe(true);
  });
});

describe('the reader’s own scrolling', () => {
  it('is finished at half way and started after one screen', () => {
    const track = trackScroll(at(0));
    expect(track.scrolled(at(999))).toEqual({ started: false, finished: false });
    expect(track.scrolled(at(1000))).toEqual({ started: true, finished: false });
    expect(track.scrolled(at(1499)).finished).toBe(false);
    expect(track.scrolled(at(1500))).toEqual({ started: true, finished: true });
  });

  it('never finishes one that mostly fits, which counts by time on screen', () => {
    expect(trackScroll(at(0, 1200)).scrolled(at(200, 1200)).finished).toBe(false);
  });

  it('ignores a place the app set, and measures from it', () => {
    const track = trackScroll(at(0));
    track.placed(at(3500));
    expect(track.scrolled(at(3500))).toEqual({ started: false, finished: false });
    expect(track.scrolled(at(3510))).toEqual({ started: false, finished: true });
    expect(track.scrolled(at(2500)).started).toBe(true);
  });

  it('ignores a scroll that came with a new size, and keeps how far the reader moved', () => {
    const track = trackScroll(at(0));
    track.scrolled(at(600));
    // Rotated: the text is shorter, so the same place is now near the end.
    expect(track.scrolled(at(2000, 2600))).toEqual({ started: false, finished: false });
    expect(track.scrolled(at(2000, 2600))).toEqual({ started: false, finished: false });
    track.relaid(at(3000, 5000));
    expect(track.scrolled(at(3400, 5000))).toEqual({ started: true, finished: true });
  });
});
