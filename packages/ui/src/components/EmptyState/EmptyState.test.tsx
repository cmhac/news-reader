import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EmptyState } from './EmptyState';

describe('EmptyState', () => {
  it('says what happened and what to do next', () => {
    render(
      <EmptyState
        title="That is everything."
        body="Nothing has come in since 2:41 PM."
        actions={<button type="button">Check now</button>}
      />,
    );
    expect(screen.getByRole('heading', { name: 'That is everything.' })).toBeInTheDocument();
    expect(screen.getByText('Nothing has come in since 2:41 PM.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check now' })).toBeInTheDocument();
  });

  it('works without actions', () => {
    const { container } = render(<EmptyState title="Empty" body="Nothing here." />);
    expect(container.querySelector('.nr-state__actions')).toBeNull();
  });
});
