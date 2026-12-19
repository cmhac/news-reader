import { createRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FindBar, type FindBarProps } from './FindBar';

const props = (over: Partial<FindBarProps> = {}): FindBarProps => ({
  query: 'reader',
  onQueryChange: vi.fn(),
  count: '3 of 11',
  hasMatches: true,
  onNext: vi.fn(),
  onPrevious: vi.fn(),
  onClose: vi.fn(),
  ...over,
});

describe('FindBar (spec 109)', () => {
  it('is a search landmark with a named box, a live count and three named buttons', () => {
    render(<FindBar {...props()} />);
    expect(screen.getByRole('search')).toBeInTheDocument();
    const box = screen.getByRole('searchbox', { name: 'Find' });
    expect(box).toHaveValue('reader');
    expect(box).toHaveAttribute('placeholder', 'Find');
    const count = screen.getByText('3 of 11');
    expect(count).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByRole('button', { name: 'Previous match' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Next match' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Close find' })).toBeEnabled();
  });

  it('reports what the reader types', () => {
    const p = props();
    render(<FindBar {...p} />);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Find' }), { target: { value: 'x' } });
    expect(p.onQueryChange).toHaveBeenCalledWith('x');
  });

  it('disables the arrows with no matches and marks "No matches" plainly', () => {
    render(<FindBar {...props({ query: 'zzz', count: 'No matches', hasMatches: false })} />);
    expect(screen.getByRole('button', { name: 'Previous match' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next match' })).toBeDisabled();
    expect(screen.getByText('No matches')).toHaveClass('nr-find-bar__count--none');
  });

  it('steps with the buttons, Enter and Shift+Enter, and closes with the button and Escape', () => {
    const p = props();
    render(<FindBar {...p} />);
    fireEvent.click(screen.getByRole('button', { name: 'Next match' }));
    fireEvent.click(screen.getByRole('button', { name: 'Previous match' }));
    expect(p.onNext).toHaveBeenCalledTimes(1);
    expect(p.onPrevious).toHaveBeenCalledTimes(1);
    const box = screen.getByRole('searchbox', { name: 'Find' });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(p.onNext).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(box, { key: 'Enter', shiftKey: true });
    expect(p.onPrevious).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(box, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Close find' }));
    expect(p.onClose).toHaveBeenCalledTimes(2);
  });

  it('ignores Enter with no matches and other keys', () => {
    const p = props({ hasMatches: false, count: 'No matches' });
    render(<FindBar {...p} />);
    const box = screen.getByRole('searchbox', { name: 'Find' });
    fireEvent.keyDown(box, { key: 'Enter' });
    fireEvent.keyDown(box, { key: 'a' });
    expect(p.onNext).not.toHaveBeenCalled();
    expect(p.onPrevious).not.toHaveBeenCalled();
    expect(p.onClose).not.toHaveBeenCalled();
  });

  it('hands the box to its owner so it can be focused and selected', () => {
    const inputRef = createRef<HTMLInputElement>();
    render(<FindBar {...props({ inputRef })} />);
    expect(inputRef.current).toBe(screen.getByRole('searchbox', { name: 'Find' }));
  });
});
