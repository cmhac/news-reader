import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SwipeRow } from './SwipeRow';

const setup = (width = 300) => {
  const onSwipe = vi.fn();
  const outer = vi.fn();
  const { container } = render(
    <div onTouchMove={outer}>
      <SwipeRow label="Hide" onSwipe={onSwipe}>
        <p>Item</p>
      </SwipeRow>
    </div>,
  );
  const row = container.querySelector('.nr-swipe') as HTMLElement;
  Object.defineProperty(row, 'offsetWidth', { configurable: true, value: width });
  const touch = (type: 'start' | 'move' | 'end', x = 0, y = 0) => {
    const init = { touches: [{ clientX: x, clientY: y }] };
    if (type === 'start') fireEvent.touchStart(row, init);
    else if (type === 'move') fireEvent.touchMove(row, init);
    else fireEvent.touchEnd(row, { touches: [] });
  };
  return { row, touch, onSwipe, outer };
};

describe('SwipeRow (spec 043)', () => {
  it('hides after a left swipe past a third of the row, showing the strip while dragging', () => {
    const { row, touch, onSwipe, outer } = setup();
    touch('start', 200, 10);
    touch('move', 195, 11);
    expect(row).not.toHaveAttribute('data-swiping');
    touch('move', 150, 12);
    touch('move', 80, 12);
    expect(row).toHaveAttribute('data-swiping', 'true');
    expect(screen.getByText('Hide')).toBeInTheDocument();
    expect((row.querySelector('.nr-swipe__layer') as HTMLElement).style.transform).toBe(
      'translateX(-120px)',
    );
    expect(outer).toHaveBeenCalledTimes(1);
    touch('end');
    expect(onSwipe).toHaveBeenCalledTimes(1);
    expect(row).not.toHaveAttribute('data-swiping');
    expect(screen.queryByText('Hide')).toBeNull();
  });

  it('springs back after a short swipe', () => {
    const { touch, onSwipe } = setup();
    touch('start', 200, 10);
    touch('move', 150, 10);
    touch('end');
    expect(onSwipe).not.toHaveBeenCalled();
  });

  it('leaves vertical drags to scrolling and never moves right', () => {
    const { row, touch, onSwipe, outer } = setup();
    touch('start', 200, 10);
    touch('move', 190, 60);
    touch('move', 20, 60);
    expect(row).not.toHaveAttribute('data-swiping');
    expect(outer).toHaveBeenCalledTimes(2);
    touch('end');
    expect(onSwipe).not.toHaveBeenCalled();
    touch('start', 100, 10);
    touch('move', 250, 10);
    expect(row).not.toHaveAttribute('data-swiping');
    touch('end');
    expect(onSwipe).not.toHaveBeenCalled();
    touch('move', 0, 0);
  });
});
