import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ErrorState } from './ErrorState';

describe('ErrorState', () => {
  it('shows an inline banner for one failed source and announces it politely', () => {
    const { container } = render(
      <ErrorState
        tone="inline"
        title="The Wall Street Journal did not answer."
        body="Last good check was 1:12 PM."
        actions={<button type="button">Try again</button>}
      />,
    );
    expect(container.querySelector('.nr-state--inline')).not.toBeNull();
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('shows a page state with a heading, and defaults to the page tone', () => {
    const { container } = render(
      <ErrorState title="You are offline." body="40 items still open." />,
    );
    expect(container.querySelector('.nr-state--page')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'You are offline.' })).toBeInTheDocument();
    expect(container.querySelector('.nr-state__actions')).toBeNull();
  });

  it('leaves out the body when the title says it all', () => {
    const { container } = render(<ErrorState title="Couldn’t load your feed" />);
    expect(screen.getByRole('heading', { name: 'Couldn’t load your feed' })).toBeInTheDocument();
    expect(container.querySelector('.nr-state__body')).toBeNull();
  });
});
