import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PART_ATTR, useSectionSpy } from './useSectionSpy';

const TALL = 1000;
const VIEW = 500;
const KEYS = ['one', 'two', 'three'];
const HEADING_AT = 32;

function Harness({ keys = KEYS, enabled = true, bar = 0 }) {
  const list = useRef<HTMLDivElement>(null);
  const spy = useSectionSpy({ list, keys, enabled });
  return (
    <>
      <div ref={list} data-testid="list">
        {bar > 0 ? <nav className="nr-topicbar" data-h={bar} /> : null}
        {keys.map((k) => (
          <section key={k} {...{ [PART_ATTR]: k }}>
            {k === 'three' ? null : <h2>{k}</h2>}
          </section>
        ))}
      </div>
      <p data-testid="current">{spy.current}</p>
      <button onClick={() => spy.jump('two')}>to two</button>
      <button onClick={() => spy.jump('one')}>to one</button>
      <button onClick={() => spy.jump('three')}>to three</button>
      <button onClick={() => spy.jump('gone')}>to gone</button>
    </>
  );
}

const list = () => screen.getByTestId('list');
const current = () => screen.getByTestId('current').textContent;
const scrollTo = vi.fn();
const move = (top: number) => {
  list().scrollTop = top;
  fireEvent.scroll(list());
};

beforeEach(() => {
  vi.useFakeTimers();
  scrollTo.mockReset();
  vi.spyOn(Element.prototype, 'scrollTo').mockImplementation(scrollTo);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(VIEW);
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(TALL * 3);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return Number(this.getAttribute('data-h'));
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const part = this.closest(`[${PART_ATTR}]`)?.getAttribute(PART_ATTR);
    if (!part) return { top: 0 } as DOMRect;
    const inside = this.tagName === 'H2' ? HEADING_AT : 0;
    return { top: KEYS.indexOf(part) * TALL + inside - list().scrollTop } as DOMRect;
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useSectionSpy', () => {
  it('follows the part being read, and is on the last one at the end of the list', () => {
    render(<Harness />);
    expect(current()).toBe('one');
    move(TALL - 60);
    expect(current()).toBe('one');
    move(TALL - 40);
    expect(current()).toBe('two');
    move(TALL * 2 - VIEW);
    expect(current()).toBe('two');
    move(TALL * 3 - VIEW);
    expect(current()).toBe('three');
  });

  it('allows for the bar that covers the top of the list', () => {
    render(<Harness bar={40} />);
    move(TALL - 80);
    expect(current()).toBe('two');
  });

  it('marks the part jumped to until the movement ends, then follows again', () => {
    render(<Harness bar={40} />);
    fireEvent.click(screen.getByText('to two'));
    expect(current()).toBe('two');
    // Its heading ends up under the bar, with 8 px to spare.
    expect(scrollTo).toHaveBeenCalledWith({ top: TALL + HEADING_AT - 40 - 8, behavior: 'smooth' });
    move(100);
    expect(current()).toBe('two');
    fireEvent(list(), new Event('scrollend'));
    move(200);
    expect(current()).toBe('one');
  });

  it('goes to the very top for the first part, and to the part itself when it has no heading', () => {
    render(<Harness />);
    move(1500);
    fireEvent.click(screen.getByText('to one'));
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'smooth' });
    fireEvent.click(screen.getByText('to three'));
    expect(scrollTo).toHaveBeenLastCalledWith({ top: TALL * 2 - 8, behavior: 'smooth' });
  });

  it('jumps without a movement for readers who ask for less motion', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    render(<Harness />);
    fireEvent.click(screen.getByText('to two'));
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'auto' }));
  });

  it('ends a jump by itself where the browser doesn’t say so, or when the reader scrolls', () => {
    render(<Harness />);
    fireEvent.click(screen.getByText('to two'));
    act(() => void vi.advanceTimersByTime(1000));
    move(10);
    expect(current()).toBe('one');
    fireEvent.click(screen.getByText('to two'));
    move(20);
    act(() => void vi.advanceTimersByTime(1000));
    move(30);
    expect(current()).toBe('one');
    fireEvent.click(screen.getByText('to two'));
    fireEvent.wheel(list());
    move(40);
    expect(current()).toBe('one');
  });

  it('keeps the part jumped to through a slow device’s pause between frames', () => {
    render(<Harness />);
    fireEvent.click(screen.getByText('to two'));
    act(() => void vi.advanceTimersByTime(400));
    move(100);
    act(() => void vi.advanceTimersByTime(400));
    move(200);
    expect(current()).toBe('two');
  });

  it('follows at once after a jump to where the list already is', () => {
    render(<Harness />);
    fireEvent.click(screen.getByText('to one'));
    move(TALL);
    expect(current()).toBe('two');
  });

  it('does nothing for a part that has gone, while off, or with no parts', () => {
    const { rerender } = render(<Harness />);
    fireEvent.click(screen.getByText('to gone'));
    expect(scrollTo).not.toHaveBeenCalled();
    rerender(<Harness enabled={false} />);
    move(TALL);
    expect(current()).toBe('one');
    rerender(<Harness keys={[]} />);
    expect(current()).toBe('');
  });
});
