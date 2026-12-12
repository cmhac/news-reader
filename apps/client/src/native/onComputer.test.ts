import { describe, expect, it, vi } from 'vitest';
import { onComputer } from './onComputer';
import { setCoarse } from '../test-setup';

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => false } }));

describe('onComputer (spec 058 research R2, the spec 054 rule)', () => {
  it('is true in the desktop app, even on a touch laptop, and in a browser with a mouse', () => {
    expect(onComputer('desktop', false)).toBe(true);
    expect(onComputer('desktop', true)).toBe(true);
    expect(onComputer('browser', false)).toBe(true);
  });

  it('is false in the phone apps and in touch-only browsers', () => {
    expect(onComputer('phone', false)).toBe(false);
    expect(onComputer('phone', true)).toBe(false);
    expect(onComputer('browser', true)).toBe(false);
  });

  it('reads the device by default', () => {
    expect(onComputer()).toBe(true);
    setCoarse(true);
    expect(onComputer()).toBe(false);
  });
});
