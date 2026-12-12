import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SenderCaret } from './SenderCaret';

describe('SenderCaret', () => {
  it('names what it opens, says whether it is open, and points at its panel', () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <SenderCaret open={false} controls="p1" label="Settings for PBS" onClick={onClick} />,
    );
    const caret = screen.getByRole('button', { name: 'Settings for PBS' });
    expect(caret).toHaveAttribute('aria-expanded', 'false');
    expect(caret).toHaveAttribute('aria-controls', 'p1');
    expect(caret).toHaveClass('nr-previews__caret');
    expect(caret.querySelector('path')).toHaveAttribute('d', 'M9 6l6 6-6 6');
    fireEvent.click(caret);
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(<SenderCaret open controls="p1" label="Settings for PBS" onClick={onClick} />);
    expect(caret).toHaveAttribute('aria-expanded', 'true');
    expect(caret.querySelector('path')).toHaveAttribute('d', 'M6 9l6 6 6-6');
  });
});
