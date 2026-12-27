import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PopupBar } from './PopupBar';

const setup = (over: { action?: boolean; error?: boolean } = {}) => {
  const onDismiss = vi.fn();
  const onAction = vi.fn();
  render(
    <>
      <button type="button">Before</button>
      <PopupBar
        text="Saved"
        action={over.action === false ? undefined : { label: 'Undo', onClick: onAction }}
        error={over.error}
        onDismiss={onDismiss}
      />
    </>,
  );
  const bar = screen.getByRole(over.error ? 'alert' : 'status');
  return { bar, onDismiss, onAction };
};

const drag = (from: Element, to: { x?: number; y?: number }, end = 'pointerUp' as const) => {
  const at = { clientX: 100 + (to.x ?? 0), clientY: 100 + (to.y ?? 0), pointerId: 1 };
  fireEvent.pointerDown(from, { clientX: 100, clientY: 100, pointerId: 1, button: 0 });
  fireEvent.pointerMove(from, at);
  fireEvent[end](from, at);
};

afterEach(() => document.documentElement.removeAttribute('data-mode'));

describe('PopupBar (spec 131)', () => {
  it('closes with the Close button and runs no action', () => {
    const { onDismiss, onAction } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(onAction).not.toHaveBeenCalled();
  });

  it('keeps the action working, and works without one', () => {
    const { onDismiss, onAction } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }), { detail: 1 });
    expect(onAction).toHaveBeenCalledOnce();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('is an alert for errors, with only Close', () => {
    const { bar } = setup({ error: true, action: false });
    expect(bar.querySelectorAll('button')).toHaveLength(1);
  });

  it('closes on Escape and gives focus back', () => {
    const { onDismiss } = setup();
    const before = screen.getByRole('button', { name: 'Before' });
    const close = screen.getByRole('button', { name: 'Close' });
    before.focus();
    close.focus();
    screen.getByRole('button', { name: 'Undo' }).focus();
    fireEvent.keyDown(screen.getByRole('button', { name: 'Undo' }), { key: 'a' });
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole('button', { name: 'Undo' }), { key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(before).toHaveFocus();
  });

  it('leaves focus where it is when pressed, so an open keyboard stays', () => {
    setup();
    expect(fireEvent.mouseDown(screen.getByRole('button', { name: 'Close' }))).toBe(false);
  });

  it('has nowhere to send focus when it came from nowhere', () => {
    const { onDismiss } = setup();
    const close = screen.getByRole('button', { name: 'Close' });
    fireEvent.focusIn(close);
    // Moving between the popup's own buttons changes nothing.
    fireEvent.focusIn(close, { relatedTarget: screen.getByRole('button', { name: 'Undo' }) });
    fireEvent.keyDown(close, { key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it.each([{ x: 80 }, { x: -80 }, { y: 50 }])('closes on a swipe of %o', (to) => {
    const { bar, onDismiss } = setup();
    drag(bar, to);
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it.each([{ x: 30 }, { y: -80 }, { x: 3 }])('stays after a drag of %o', (to) => {
    const { bar, onDismiss } = setup();
    drag(bar, to);
    expect(onDismiss).not.toHaveBeenCalled();
    expect(bar.style.transform).toBe('');
  });

  it('follows the finger, and goes back when the browser cancels', () => {
    const { bar, onDismiss } = setup();
    bar.setPointerCapture = vi.fn();
    fireEvent.pointerMove(bar, { clientX: 150, clientY: 100, pointerId: 1 });
    fireEvent.pointerUp(bar, { pointerId: 1 });
    fireEvent.pointerDown(bar, { clientX: 100, clientY: 100, pointerId: 1, button: 0 });
    fireEvent.pointerMove(bar, { clientX: 160, clientY: 100, pointerId: 1 });
    expect(bar.style.transform).toContain('60px');
    expect(bar.setPointerCapture).toHaveBeenCalledWith(1);
    fireEvent.pointerMove(bar, { clientX: 170, clientY: 100, pointerId: 1 });
    expect(bar.style.transform).toContain('70px');
    expect(bar.setPointerCapture).toHaveBeenCalledOnce();
    fireEvent.pointerCancel(bar, { pointerId: 1 });
    expect(bar.style.transform).toBe('');
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('does not run an action that a swipe started on', () => {
    const { onAction } = setup();
    const undo = screen.getByRole('button', { name: 'Undo' });
    drag(undo, { x: 30 });
    fireEvent.click(undo, { detail: 1 });
    expect(onAction).not.toHaveBeenCalled();
    fireEvent.click(undo, { detail: 0 });
    expect(onAction).toHaveBeenCalledOnce();
  });

  it('does not move in E-reader mode or for a right button', () => {
    const { bar, onDismiss } = setup();
    fireEvent.pointerDown(bar, { clientX: 100, clientY: 100, pointerId: 1, button: 2 });
    fireEvent.pointerMove(bar, { clientX: 200, clientY: 100, pointerId: 1 });
    document.documentElement.setAttribute('data-mode', 'eink');
    drag(bar, { x: 90 });
    expect(bar.style.transform).toBe('');
    expect(onDismiss).not.toHaveBeenCalled();
  });
});
