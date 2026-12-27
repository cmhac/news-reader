import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SmallFollow } from './SmallFollow';

describe('the small Follow button (spec 122)', () => {
  it('shows a plus and Follow, then a check and Following', () => {
    const onClick = vi.fn();
    const { container, rerender } = render(
      <SmallFollow following={false} label="Follow Courts" onClick={onClick} />,
    );
    const button = screen.getByRole('button', { name: 'Follow Courts' });
    expect(button).toHaveTextContent('Follow');
    expect(container.querySelector('[data-icon="plus"]')).not.toBeNull();
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();

    rerender(<SmallFollow following label="Following Courts" onClick={onClick} pressed disabled />);
    const following = screen.getByRole('button', { name: 'Following Courts' });
    expect(following).toHaveTextContent('Following');
    expect(following).toHaveAttribute('aria-pressed', 'true');
    expect(following).toBeDisabled();
    expect(container.querySelector('[data-icon="check"]')).not.toBeNull();
  });
});
