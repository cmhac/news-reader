import { describe, expect, it } from 'vitest';
import { edgeZone, turnFromKey, turnFromSwipe, turnFromTap } from './turnGestures';

describe('turnFromKey', () => {
  it('goes forward on Page Down and the right or down arrows, back on the others', () => {
    for (const key of ['PageDown', 'ArrowRight', 'ArrowDown'])
      expect(turnFromKey(key)).toBe('next');
    for (const key of ['PageUp', 'ArrowLeft', 'ArrowUp']) expect(turnFromKey(key)).toBe('prev');
    expect(turnFromKey('Enter')).toBeNull();
    expect(turnFromKey(' ')).toBeNull();
  });
});

describe('edge zones', () => {
  it('are 15% of the width, never wider than 64 px', () => {
    expect(edgeZone(300)).toBe(45);
    expect(edgeZone(1000)).toBe(64);
  });

  it('turn on taps near the edges only', () => {
    const box = { left: 100, width: 300 };
    expect(turnFromTap(110, box, 1)).toBe('prev');
    expect(turnFromTap(390, box, 1)).toBe('next');
    expect(turnFromTap(250, box, 1)).toBeNull();
  });

  it('ignore clicks made with the keyboard (no pointer position)', () => {
    expect(turnFromTap(100, { left: 100, width: 300 }, 0)).toBeNull();
  });
});

describe('turnFromSwipe', () => {
  it('turns on a mostly sideways movement of at least 48 px', () => {
    expect(turnFromSwipe(-60, 10)).toBe('next');
    expect(turnFromSwipe(60, -5)).toBe('prev');
  });

  it('ignores short or mostly vertical movements', () => {
    expect(turnFromSwipe(-40, 0)).toBeNull();
    expect(turnFromSwipe(-60, 80)).toBeNull();
  });
});
