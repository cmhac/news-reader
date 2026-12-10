import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { demoFeedApi, demoNewsletterApi } from './data/demoApi';

describe('App', () => {
  it('sends unknown and old article paths to the feed', async () => {
    window.history.pushState({}, '', '/article/1');
    render(<App backend={{ kind: 'demo', feed: demoFeedApi(), senders: demoNewsletterApi() }} />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Feed' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/feed');
  });

  it('chooses the backend from the build when none is given', async () => {
    window.history.pushState({}, '', '/privacy');
    render(<App />);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Privacy policy' }),
    ).toBeInTheDocument();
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
