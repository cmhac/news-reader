import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BackButton } from './BackButton';

describe('the back arrow (spec 122)', () => {
  it('is named by where it goes and calls back on a tap', () => {
    const onClick = vi.fn();
    render(<BackButton label="Back to Sources" onClick={onClick} />);
    fireEvent.click(screen.getByRole('button', { name: 'Back to Sources' }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});
