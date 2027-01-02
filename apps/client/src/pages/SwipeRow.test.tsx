import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SwipeRow } from './SwipeRow';

const setup = ({ hides = true, queued = false } = {}) => {
  const onHide = vi.fn();
  const onQueue = vi.fn();
  const outer = vi.fn();
  const { container } = render(
    <div onTouchMove={outer}>
      <SwipeRow
        hide={hides ? { label: 'Hide', onSwipe: onHide } : undefined}
        queue={{ queued, onSwipe: onQueue }}
      >
        <p>Item</p>
      </SwipeRow>
    </div>,
  );
  const row = container.querySelector('.nr-swipe') as HTMLElement;
  Object.defineProperty(row, 'offsetWidth', { configurable: true, value: 300 });
  const touch = (type: 'start' | 'move' | 'end', x = 0, y = 0) => {
    const init = { touches: [{ clientX: x, clientY: y }] };
    if (type === 'start') fireEvent.touchStart(row, init);
    else if (type === 'move') fireEvent.touchMove(row, init);
    else fireEvent.touchEnd(row, { touches: [] });
  };
  const shift = () => (row.querySelector('.nr-swipe__layer') as HTMLElement).style.transform;
  const strip = () => row.querySelector('.nr-swipe__strip--queue');
  return { row, touch, onHide, onQueue, outer, shift, strip };
};

describe('SwipeRow to the left (spec 043)', () => {
  it('hides after a left swipe past a third of the row, showing the strip while dragging', () => {
    const { row, touch, onHide, onQueue, outer, shift } = setup();
    touch('start', 200, 10);
    touch('move', 195, 11);
    expect(row).not.toHaveAttribute('data-swiping');
    touch('move', 150, 12);
    touch('move', 80, 12);
    expect(row).toHaveAttribute('data-swiping', 'true');
    expect(screen.getByText('Hide')).toBeInTheDocument();
    expect(shift()).toBe('translateX(-120px)');
    expect(outer).toHaveBeenCalledTimes(1);
    touch('end');
    expect(onHide).toHaveBeenCalledTimes(1);
    expect(onQueue).not.toHaveBeenCalled();
    expect(row).not.toHaveAttribute('data-swiping');
    expect(screen.queryByText('Hide')).toBeNull();
  });

  it('springs back after a short swipe', () => {
    const { touch, onHide } = setup();
    touch('start', 200, 10);
    touch('move', 150, 10);
    touch('end');
    expect(onHide).not.toHaveBeenCalled();
  });

  it('leaves vertical drags to scrolling', () => {
    const { row, touch, onHide, onQueue, outer } = setup();
    touch('start', 200, 10);
    touch('move', 190, 60);
    touch('move', 20, 60);
    expect(row).not.toHaveAttribute('data-swiping');
    expect(outer).toHaveBeenCalledTimes(2);
    touch('end');
    expect(onHide).not.toHaveBeenCalled();
    expect(onQueue).not.toHaveBeenCalled();
    touch('move', 0, 0);
    expect(row).not.toHaveAttribute('data-swiping');
  });

  it('stays put where nothing can be hidden', () => {
    const { row, touch, shift } = setup({ hides: false });
    touch('start', 250, 10);
    touch('move', 100, 10);
    expect(shift()).toBe('');
    expect(row).not.toHaveAttribute('data-swiping');
    touch('end');
  });
});

describe('SwipeRow to the right (spec 149)', () => {
  it('shows an unfilled strip, then a solid one that says what will happen', () => {
    const { touch, onQueue, onHide, shift, strip } = setup();
    touch('start', 100, 10);
    touch('move', 180, 12);
    expect(strip()).not.toHaveAttribute('data-past');
    expect(strip()).toHaveTextContent('');
    expect(shift()).toBe('translateX(80px)');
    touch('move', 220, 12);
    expect(strip()).toHaveAttribute('data-past', 'true');
    expect(strip()).toHaveTextContent('Add to queue');
    touch('end');
    expect(onQueue).toHaveBeenCalledTimes(1);
    expect(onHide).not.toHaveBeenCalled();
    expect(strip()).toBeNull();
  });

  it('does nothing when let go before a third', () => {
    const { touch, onQueue } = setup();
    touch('start', 100, 10);
    touch('move', 190, 10);
    touch('end');
    expect(onQueue).not.toHaveBeenCalled();
  });

  it('says that a queued item will be removed', () => {
    const { touch, onQueue, strip } = setup({ queued: true });
    touch('start', 100, 10);
    touch('move', 250, 10);
    expect(strip()).toHaveTextContent('Remove from queue');
    touch('end');
    expect(onQueue).toHaveBeenCalledTimes(1);
  });

  it('leaves a swipe from the left edge of the screen to the phone', () => {
    const { touch, onQueue, strip } = setup();
    touch('start', 23, 10);
    touch('move', 250, 10);
    expect(strip()).toBeNull();
    touch('end');
    expect(onQueue).not.toHaveBeenCalled();
    touch('start', 24, 10);
    touch('move', 250, 10);
    touch('end');
    expect(onQueue).toHaveBeenCalledTimes(1);
  });
});
