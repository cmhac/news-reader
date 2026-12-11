import { fireEvent, screen } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { NOW, renderAt, where } from '../../tests/app';
import { demoFeedApi } from '../data/demoApi';
import { FeedScreen } from './Feed';

// Spec 048: a back button left of the source name on a single-source feed.

const routes = <Route path="/feed/*" element={<FeedScreen />} />;
const start = (path: string, hidden?: Set<string>) =>
  renderAt({ path, routes, feed: demoFeedApi(NOW, hidden) });
const back = () => screen.queryByRole('button', { name: 'Back to all sources' });

const expectFullFeed = async () => {
  expect(await screen.findByRole('heading', { level: 1, name: 'Feed' })).toBeInTheDocument();
  expect(where()).toBe('/feed');
  expect(screen.getByRole('button', { name: 'Sources ▾' })).toBeInTheDocument();
  expect(back()).toBeNull();
};

describe('back to all sources', () => {
  it('is not shown on the full feed', async () => {
    start('/feed');
    await screen.findAllByRole('article');
    expect(back()).toBeNull();
  });

  for (const [what, path, name] of [
    ['an outlet', '/feed?source=demo-outlet-2', 'Los Angeles Times'],
    ['a newsletter sender', '/feed?sender=demo-sender-1', 'Platformer'],
  ] as const) {
    it(`sits just before ${what}'s name and returns to the full feed`, async () => {
      start(path);
      const heading = await screen.findByRole('heading', { level: 1, name });
      const button = back() as HTMLElement;
      expect(button).toBeInTheDocument();
      expect(button.nextElementSibling).toBe(heading);
      fireEvent.click(button);
      await expectFullFeed();
    });
  }

  it('closes an open source list', async () => {
    start('/feed?source=demo-outlet-2');
    await screen.findAllByRole('article');
    fireEvent.click(screen.getByRole('button', { name: 'Sources ▾' }));
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    fireEvent.click(back() as HTMLElement);
    await expectFullFeed();
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('works from the empty state of a source with no items', async () => {
    start('/feed?source=demo-outlet-3');
    expect(await screen.findByText('Nothing from Miami Herald yet.')).toBeInTheDocument();
    fireEvent.click(back() as HTMLElement);
    await expectFullFeed();
  });

  it('returns to the full feed from a source hidden from the feed', async () => {
    start('/feed?source=demo-outlet-1', new Set(['demo-outlet-1']));
    expect(await screen.findByText(/You hid Chicago Tribune from your feed/)).toBeInTheDocument();
    fireEvent.click(back() as HTMLElement);
    await expectFullFeed();
  });
});
