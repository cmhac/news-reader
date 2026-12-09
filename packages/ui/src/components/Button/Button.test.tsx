import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';

describe('Button', () => {
  it('is a real button that defaults to secondary and type=button', () => {
    render(<Button>All sources</Button>);
    const b = screen.getByRole('button', { name: 'All sources' });
    expect(b).toHaveAttribute('type', 'button');
    expect(b).toHaveClass('nr-button--secondary');
  });

  it('can be primary and passes native props through', () => {
    const onClick = vi.fn();
    render(
      <Button variant="primary" onClick={onClick}>
        Check now
      </Button>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Check now' }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getByRole('button')).toHaveClass('nr-button--primary');
  });
});
