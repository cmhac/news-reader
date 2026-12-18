import { describe, expect, it, vi } from 'vitest';
import { openPath } from './openPath';

describe('openPath', () => {
  it('goes to the address', () => {
    const assign = vi.fn();
    openPath('/feed', { assign });
    expect(assign).toHaveBeenCalledWith('/feed');
    openPath('#alerts');
    expect(window.location.hash).toBe('#alerts');
  });
});
