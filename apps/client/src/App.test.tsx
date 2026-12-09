import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('redirects unknown paths to the feed', async () => {
    window.history.pushState({}, '', '/nowhere');
    render(<App />);
    expect(await screen.findByText('Placeholder story one')).toBeInTheDocument();
  });

  it('serves the design system snapshot pages under /__ui/', async () => {
    window.history.pushState({}, '', '/__ui/states?mode=dark');
    render(<App />);
    expect(
      await screen.findByRole('heading', { name: 'Empty and error states' }),
    ).toBeInTheDocument();
    await waitFor(() => expect(document.documentElement.getAttribute('data-mode')).toBe('dark'));
  });
});
