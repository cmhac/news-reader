import { afterEach, describe, expect, it, vi } from 'vitest';
import { startKeyboardSpace } from './keyboardSpace';

/** Spec 132: the covered height is measured only while a text box has focus. */
const root = document.documentElement;
const inset = () => root.style.getPropertyValue('--nr-keyboard');

const fakeViewport = (height: number, scale = 1) =>
  Object.assign(new EventTarget(), { height, scale, offsetTop: 0 });

function start(viewport: ReturnType<typeof fakeViewport>) {
  Object.defineProperty(root, 'clientHeight', { value: 800, configurable: true });
  vi.stubGlobal('visualViewport', viewport);
  return startKeyboardSpace(window);
}

function field(html = '<input type="search" />') {
  document.body.innerHTML = html;
  const el = document.body.firstElementChild as HTMLElement;
  el.scrollIntoView = vi.fn();
  el.focus();
  return el;
}

describe('startKeyboardSpace', () => {
  let stop = () => {};
  afterEach(() => {
    stop();
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('leaves room for the keyboard, then gives it back', () => {
    const viewport = fakeViewport(800);
    stop = start(viewport);
    const input = field();
    viewport.height = 450;
    viewport.dispatchEvent(new Event('resize'));
    expect(inset()).toBe('350px');
    expect(root.dataset.keyboard).toBe('open');
    expect(input.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
    viewport.height = 800;
    viewport.dispatchEvent(new Event('resize'));
    expect(inset()).toBe('');
    expect(root.dataset.keyboard).toBeUndefined();
  });

  it('undoes the page scroll iPhone adds', () => {
    const viewport = fakeViewport(450);
    viewport.offsetTop = 120;
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    stop = start(viewport);
    field('<textarea></textarea>');
    viewport.dispatchEvent(new Event('scroll'));
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it.each([
    ['nothing focused', '<div tabindex="0"></div>', 450, 1],
    ['a checkbox', '<input type="checkbox" />', 450, 1],
    ['pinch zoom', '<input />', 400, 2],
    ['a small toolbar change', '<input />', 740, 1],
  ])('ignores %s', (_name, html, height, scale) => {
    const viewport = fakeViewport(height, scale);
    stop = start(viewport);
    field(html);
    viewport.dispatchEvent(new Event('resize'));
    expect(inset()).toBe('');
  });

  it('gives the room back when the text box loses focus, and when stopped', async () => {
    const viewport = fakeViewport(450);
    stop = start(viewport);
    const input = field();
    expect(inset()).toBe('350px');
    input.blur();
    await Promise.resolve();
    expect(inset()).toBe('');
    input.focus();
    stop();
    expect(inset()).toBe('');
    viewport.dispatchEvent(new Event('resize'));
    expect(inset()).toBe('');
  });

  it('does nothing where the browser cannot measure', () => {
    vi.stubGlobal('visualViewport', null);
    stop = startKeyboardSpace(window);
    field();
    expect(inset()).toBe('');
  });
});
