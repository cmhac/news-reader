import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { UnsaveKept } from './UnsaveKept';

describe('UnsaveKept (spec 100)', () => {
  it('asks before deleting a kept newsletter and focuses Cancel', () => {
    render(<UnsaveKept name="Sample Daily" onConfirm={vi.fn()} onCancel={vi.fn()} />);
    const dialog = screen.getByRole('alertdialog', { name: 'Delete this newsletter?' });
    expect(dialog).toHaveAccessibleDescription(
      'You no longer follow Sample Daily, so unsaving this newsletter deletes it',
    );
    expect([...dialog.querySelectorAll('button')].map((b) => b.textContent)).toEqual([
      'Cancel',
      'Unsave',
    ]);
    expect(dialog.querySelector('[data-cancel]')).toHaveFocus();
  });

  it('confirms, cancels from the button, the backdrop or Escape, and waits while busy', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const { rerender } = render(
      <UnsaveKept name="Sample Daily" onConfirm={onConfirm} onCancel={onCancel} />,
    );
    const dialog = screen.getByRole('alertdialog');
    fireEvent.click(screen.getByRole('button', { name: 'Unsave' }));
    expect(onConfirm).toHaveBeenCalledOnce();
    fireEvent.click(dialog.querySelector('[data-cancel]')!);
    fireEvent.click(document.querySelector('.nr-backdrop')!);
    fireEvent.keyDown(dialog, { key: 'Escape' });
    fireEvent.keyDown(dialog, { key: 'Enter' });
    expect(onCancel).toHaveBeenCalledTimes(3);
    rerender(<UnsaveKept name="Sample Daily" busy onConfirm={onConfirm} onCancel={onCancel} />);
    expect(screen.getByRole('button', { name: 'Unsave' })).toBeDisabled();
  });
});
