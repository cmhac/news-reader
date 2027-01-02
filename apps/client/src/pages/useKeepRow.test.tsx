import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useKeepRow } from './useKeepRow';

// Spec 148: rows are 100 px tall when the phone is upright and 50 px when it is sideways.
let resize: (() => void)[] = [];
let width = 400;
const disconnect = vi.fn();

const list = () => {
  const el = document.createElement('div');
  el.innerHTML = Array.from({ length: 20 }, (_, n) => `<div data-row="r${n}"></div>`).join('');
  document.body.replaceChildren(el);
  Object.defineProperty(el, 'clientWidth', { configurable: true, get: () => width });
  const tall = () => (width === 800 ? 50 : 100);
  el.getBoundingClientRect = () => ({ top: 0, bottom: 300, height: 300 }) as DOMRect;
  [...el.children].forEach((row, n) => {
    row.getBoundingClientRect = () => {
      const top = n * tall() - el.scrollTop;
      return { top, bottom: top + tall() } as DOMRect;
    };
  });
  return el;
};
const scroll = (el: HTMLElement, top: number) => {
  el.scrollTop = top;
  el.dispatchEvent(new Event('scroll'));
  vi.advanceTimersByTime(150);
};
const turn = (to: number) => {
  width = to;
  resize.forEach((fn) => fn());
};
const use = (el: HTMLElement | null, enabled = true) =>
  renderHook(({ on }) => useKeepRow({ current: el }, on), { initialProps: { on: enabled } });

beforeEach(() => {
  vi.useFakeTimers();
  resize = [];
  width = 400;
  disconnect.mockClear();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: () => void) {
        resize.push(cb);
      }
      observe() {}
      disconnect = disconnect;
    },
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('useKeepRow', () => {
  it('keeps the row at the top when the phone turns, and turning back is exact', () => {
    const el = list();
    use(el);
    scroll(el, 620);
    turn(800);
    // r7 was 80 px down; it is 350 px into the list now.
    expect(el.scrollTop).toBe(270);
    scroll(el, 270);
    turn(400);
    expect(el.scrollTop).toBe(620);
  });

  it('follows the reader again once they scroll', () => {
    const el = list();
    use(el);
    scroll(el, 600);
    turn(800);
    scroll(el, 400);
    turn(400);
    expect(el.scrollTop).toBe(800);
  });

  it('leaves the top of the list, a hidden list and the same width alone', () => {
    const el = list();
    use(el);
    scroll(el, 0);
    turn(800);
    expect(el.scrollTop).toBe(0);
    scroll(el, 300);
    turn(0);
    turn(800);
    expect(el.scrollTop).toBe(300);
  });

  it('does not take a place from a scroll that turning caused', () => {
    const el = list();
    use(el);
    scroll(el, 600);
    width = 800;
    scroll(el, 100);
    resize.forEach((fn) => fn());
    expect(el.scrollTop).toBe(300);
  });

  it('is off in E-reader, without a list, and when the page closes', () => {
    use(list(), false);
    use(null);
    expect(resize).toHaveLength(0);
    use(list()).unmount();
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
