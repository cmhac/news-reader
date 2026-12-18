import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NOT_SAVED, StopFollowing, stoppedText } from './StopFollowing';

describe('StopFollowing (spec 057)', () => {
  it('asks by name, says what happens, and focuses Cancel', () => {
    render(<StopFollowing name="Platformer" onConfirm={vi.fn()} onCancel={vi.fn()} />);
    const dialog = screen.getByRole('alertdialog', { name: 'Stop following Platformer?' });
    expect(dialog).toHaveAccessibleDescription(
      'Its other newsletters will be removed from News reader, and new ones will not be stored. Your Gmail is not changed. You can follow it again from Review newsletters on Sources.',
    );
    const buttons = [...dialog.querySelectorAll('button')].map((b) => b.textContent);
    expect(buttons).toEqual(['Cancel', 'Stop following']);
    expect(dialog.querySelector('[data-cancel]')).toHaveFocus();
  });

  it('confirms, cancels from the button, the backdrop or Escape', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<StopFollowing name="Platformer" onConfirm={onConfirm} onCancel={onCancel} />);
    const dialog = screen.getByRole('alertdialog');
    fireEvent.click(screen.getByRole('button', { name: 'Stop following' }));
    expect(onConfirm).toHaveBeenCalledOnce();
    fireEvent.click(dialog.querySelector('[data-cancel]')!);
    fireEvent.click(document.querySelector('.nr-backdrop')!);
    fireEvent.keyDown(dialog, { key: 'Escape' });
    fireEvent.keyDown(dialog, { key: 'Enter' });
    expect(onCancel).toHaveBeenCalledTimes(3);
  });

  it('says saved newsletters stay, when there are any (spec 100)', () => {
    const { rerender } = render(
      <StopFollowing name="Platformer" onConfirm={vi.fn()} onCancel={vi.fn()} />,
    );
    expect(screen.queryByText(/stay/)).toBeNull();
    rerender(
      <StopFollowing name="Platformer" savedCount={3} onConfirm={vi.fn()} onCancel={vi.fn()} />,
    );
    expect(
      screen.getByText('The 3 newsletters you saved stay on your Saved page.'),
    ).toBeInTheDocument();
    rerender(
      <StopFollowing name="Platformer" savedCount={1} onConfirm={vi.fn()} onCancel={vi.fn()} />,
    );
    expect(
      screen.getByText('The newsletter you saved stays on your Saved page.'),
    ).toBeInTheDocument();
    rerender(
      <StopFollowing name="Platformer" savedCount={0} onConfirm={vi.fn()} onCancel={vi.fn()} />,
    );
    expect(screen.queryByText(/stay/)).toBeNull();
  });

  it('waits while saving', () => {
    render(<StopFollowing name="Platformer" busy onConfirm={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Stop following' })).toBeDisabled();
  });

  it('has the status and failure texts of contracts/ui.md', () => {
    expect(stoppedText('Platformer')).toBe('Stopped following Platformer.');
    expect(NOT_SAVED).toBe('That change was not saved. Try again.');
  });
});
