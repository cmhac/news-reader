import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('redirects unknown paths to the feed', async () => {
    window.history.pushState({}, '', '/nowhere');
    render(<App />);
    expect(await screen.findByText('Placeholder story one')).toBeInTheDocument();
  });
});
