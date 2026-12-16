import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FollowedRow, REVEAL_WIDTH } from './FollowedRow';

function touchRow(coarse = true) {
  const onOpen = vi.fn();
  const onStop = vi.fn();
  const view = render(
    <FollowedRow
      name="Miami Herald"
      inactive={false}
      coarse={coarse}
      onOpen={onOpen}
      onStop={onStop}
    />,
  );
  const outer = view.container.querySelector('.nr-outlet') as HTMLElement;
  const layer = view.container.querySelector('.nr-outlet__layer') as HTMLElement | null;
  return { onOpen, onStop, outer, layer };
}

const drag = (el: HTMLElement, dx: number, dy = 0) => {
  fireEvent.touchStart(el, { touches: [{ clientX: 300, clientY: 100 }] });
  fireEvent.touchMove(el, { touches: [{ clientX: 300 + dx / 2, clientY: 100 + dy / 2 }] });
  fireEvent.touchMove(el, { touches: [{ clientX: 300 + dx, clientY: 100 + dy }] });
  fireEvent.touchEnd(el);
};

describe('FollowedRow on touch screens (spec 084)', () => {
  it('reveals Stop following after a left swipe past a third, and closes with a right swipe', () => {
    const { outer, layer, onStop } = touchRow();
    drag(outer, -80);
    expect(outer).toHaveAttribute('data-open');
    expect(layer).toHaveStyle({ transform: `translateX(-${REVEAL_WIDTH}px)` });
    fireEvent.click(screen.getByRole('button', { name: 'Stop following Miami Herald' }));
    expect(onStop).toHaveBeenCalledOnce();
    drag(outer, 120);
    expect(outer).not.toHaveAttribute('data-open');
  });

  it('follows the finger while dragging, and a short swipe snaps back', () => {
    const { outer, layer } = touchRow();
    fireEvent.touchStart(outer, { touches: [{ clientX: 300, clientY: 100 }] });
    fireEvent.touchMove(outer, { touches: [{ clientX: 280, clientY: 101 }] });
    expect(layer).toHaveStyle({ transform: 'translateX(-20px)' });
    fireEvent.touchEnd(outer);
    expect(outer).not.toHaveAttribute('data-open');
    expect(layer?.style.transform).toBe('');
  });

  it('leaves a vertical drag to scrolling and ignores small moves', () => {
    const { outer, layer } = touchRow();
    drag(outer, -4, 3);
    drag(outer, -20, 120);
    expect(outer).not.toHaveAttribute('data-open');
    expect(layer?.style.transform).toBe('');
    fireEvent.touchMove(outer, { touches: [{ clientX: 1, clientY: 1 }] });
    fireEvent.touchCancel(outer);
  });

  it('opens the stories on tap, or closes the open row first', () => {
    const { outer, onOpen } = touchRow();
    const open = screen.getByRole('button', { name: /^Miami Herald/ });
    fireEvent.click(open);
    expect(onOpen).toHaveBeenCalledOnce();
    drag(outer, -80);
    fireEvent.click(open);
    expect(onOpen).toHaveBeenCalledOnce();
    expect(outer).not.toHaveAttribute('data-open');
  });

  it('opens when the Stop following button gets keyboard focus, and closes when focus leaves', () => {
    const { outer } = touchRow();
    const stop = screen.getByRole('button', { name: 'Stop following Miami Herald' });
    fireEvent.focus(stop);
    expect(outer).toHaveAttribute('data-open');
    fireEvent.blur(stop, { relatedTarget: screen.getByRole('button', { name: /^Miami Herald/ }) });
    expect(outer).toHaveAttribute('data-open');
    fireEvent.blur(stop, { relatedTarget: document.body });
    expect(outer).not.toHaveAttribute('data-open');
  });
});

describe('FollowedRow with a mouse (spec 084)', () => {
  it('has a ⋯ menu that closes with Escape', () => {
    const { onOpen } = touchRow(false);
    expect(screen.queryByRole('button', { name: /^Stop following/ })).toBeNull();
    const more = screen.getByRole('button', { name: 'More for Miami Herald' });
    fireEvent.click(more);
    const menu = screen.getByRole('menu', { name: 'More for Miami Herald' });
    fireEvent.keyDown(menu, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Miami Herald' }));
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('notes an inactive outlet', () => {
    render(
      <FollowedRow name="Old Times" inactive coarse={false} onOpen={vi.fn()} onStop={vi.fn()} />,
    );
    expect(screen.getByText('No new stories')).toBeInTheDocument();
  });
});

describe('FollowedRow for a newsletter (spec 092)', () => {
  it('shows its meta text and offers Open its newsletters in the ⋯ menu', () => {
    const onOpen = vi.fn();
    const onStop = vi.fn();
    const view = render(
      <FollowedRow
        name="Platformer"
        kind="newsletter"
        meta="No newsletters yet"
        inactive={false}
        coarse={false}
        onOpen={onOpen}
        onStop={onStop}
      />,
    );
    expect(screen.getByText('No newsletters yet')).toBeInTheDocument();
    expect(view.container.querySelector('.nr-logo[data-kind="newsletter"]')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'More for Platformer' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Open its newsletters' }));
    expect(onOpen).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'More for Platformer' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stop following' }));
    expect(onStop).toHaveBeenCalledOnce();
  });

  it('prefers its meta over the inactive note', () => {
    render(
      <FollowedRow
        name="Old Times"
        meta="3 unread"
        inactive
        coarse
        onOpen={vi.fn()}
        onStop={vi.fn()}
      />,
    );
    expect(screen.getByText('3 unread')).toBeInTheDocument();
    expect(screen.queryByText('No new stories')).toBeNull();
  });
});
