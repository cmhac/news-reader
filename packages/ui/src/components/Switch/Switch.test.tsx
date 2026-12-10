import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Switch } from './Switch';

describe('Switch', () => {
  it('is a labelled switch that reports the new value', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <Switch checked={false} onChange={onChange} label="Always load images" />,
    );
    const control = screen.getByRole('switch', { name: 'Always load images' });
    expect(control).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(control);
    expect(onChange).toHaveBeenCalledWith(true);
    rerender(<Switch checked onChange={onChange} label="Always load images" />);
    expect(control).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(control);
    expect(onChange).toHaveBeenLastCalledWith(false);
  });

  it('can be disabled while a change saves', () => {
    const onChange = vi.fn();
    render(<Switch checked onChange={onChange} label="Images" disabled />);
    expect(screen.getByRole('switch', { name: 'Images' })).toBeDisabled();
  });
});
