import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EmptyState } from './EmptyState';

describe('EmptyState', () => {
  it('says what happened and what to do next', () => {
    render(
      <EmptyState
        title="Nothing new since 2:41 PM"
        body="Check again later"
        actions={<button type="button">Check now</button>}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Nothing new since 2:41 PM' })).toBeInTheDocument();
    expect(screen.getByText('Check again later')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check now' })).toBeInTheDocument();
  });

  it('works without actions', () => {
    const { container } = render(<EmptyState title="Empty" body="Nothing here." />);
    expect(container.querySelector('.nr-state__actions')).toBeNull();
  });

  it('leaves out the body when the title says it all', () => {
    const { container } = render(<EmptyState title="Couldn’t load your feed" />);
    expect(screen.getByRole('heading', { name: 'Couldn’t load your feed' })).toBeInTheDocument();
    expect(container.querySelector('.nr-state__body')).toBeNull();
  });
});
