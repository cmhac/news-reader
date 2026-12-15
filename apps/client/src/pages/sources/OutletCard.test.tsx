import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NOW } from '../../../tests/app';
import { OutletCard } from './OutletCard';

const outlet = { id: 'o1', name: 'Tampa Bay Times', domain: 'tampabay.com', active: true };
const props = {
  outlet,
  now: NOW,
  onToggle: vi.fn(),
  onPreview: vi.fn(),
  onOpenStory: vi.fn(),
};

describe('OutletCard (spec 084)', () => {
  it('says its stories are loading and disables Follow while saving', () => {
    render(<OutletCard {...props} stories="loading" following={false} busy />);
    expect(screen.getByText('Loading recent stories…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Follow Tampa Bay Times' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^See recent stories/ })).toBeEnabled();
  });

  it('shows Following, pressed, for a followed outlet', () => {
    render(<OutletCard {...props} stories={[]} following busy={false} />);
    const button = screen.getByRole('button', { name: /^Following Tampa Bay Times/ });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button).toHaveTextContent('Following');
  });
});
