import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Switch } from './Switch';

describe('Switch', () => {
  it('is a named switch that reports the next state', () => {
    const onChange = vi.fn();
    const { rerender } = render(<Switch label="Show NBC News" checked onChange={onChange} />);
    const s = screen.getByRole('switch', { name: 'Show NBC News' });
    expect(s).toHaveAttribute('aria-checked', 'true');
    expect(s).toHaveClass('nr-switch--on');
    fireEvent.click(s);
    expect(onChange).toHaveBeenCalledWith(false);
    rerender(<Switch label="Show NBC News" checked={false} onChange={onChange} />);
    expect(s).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(s);
    expect(onChange).toHaveBeenLastCalledWith(true);
  });

  it('can be disabled while a change is saving', () => {
    const onChange = vi.fn();
    render(<Switch label="Show" checked onChange={onChange} disabled />);
    fireEvent.click(screen.getByRole('switch'));
    expect(onChange).not.toHaveBeenCalled();
  });
});
