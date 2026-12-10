import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { GoogleButton } from './GoogleButton';

describe('GoogleButton (Google branding guidelines)', () => {
  it('says Continue with Google and calls onClick once per press', () => {
    const onClick = vi.fn();
    render(<GoogleButton onClick={onClick} />);
    const b = screen.getByRole('button', { name: 'Continue with Google' });
    expect(b).toHaveAttribute('type', 'button');
    expect(b).not.toHaveAttribute('aria-busy');
    fireEvent.click(b);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('draws the full-colour G, hidden from assistive technology', () => {
    const { container } = render(<GoogleButton onClick={vi.fn()} />);
    const logo = container.querySelector('svg');
    expect(logo).toHaveAttribute('aria-hidden', 'true');
    const fills = [...container.querySelectorAll('path')].map((p) => p.getAttribute('fill'));
    expect(fills).toEqual(['#EA4335', '#4285F4', '#FBBC05', '#34A853']);
  });

  it('shows Opening Google while busy and cannot be pressed again', () => {
    const onClick = vi.fn();
    render(<GoogleButton busy onClick={onClick} />);
    const b = screen.getByRole('button', { name: 'Opening Google…' });
    expect(b).toHaveAttribute('aria-busy', 'true');
    expect(b).toBeDisabled();
    fireEvent.click(b);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('takes another label Google allows', () => {
    render(<GoogleButton label="Sign in with Google" onClick={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Sign in with Google' })).toBeInTheDocument();
  });

  it('shows another busy text when given one', () => {
    render(<GoogleButton busy busyLabel="Waiting for Google…" onClick={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Waiting for Google…' })).toBeDisabled();
  });
});
