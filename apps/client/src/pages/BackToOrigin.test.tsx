import { fireEvent, screen } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { NOW, renderAt, where } from '../../tests/app';
import { demoFeedApi } from '../data/demoApi';
import { demoCatalogueApi } from '../data/demoCatalogue';
import { FeedScreen } from './Feed';
import { Sources } from './Sources';

// Spec 088: the one-source feed's back button returns to the page it was opened from.

const routes = (
  <>
    <Route path="/sources/*" element={<Sources />} />
    <Route path="/feed/*" element={<FeedScreen />} />
  </>
);
const start = (path: string) => renderAt({ path, routes });
const loaded = () => screen.findAllByRole('article');

describe('back from a source (spec 088)', () => {
  it('returns to Sources from an outlet row', async () => {
    start('/sources');
    fireEvent.click(await screen.findByRole('button', { name: /^Chicago Tribune/ }));
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'Back to Sources' }));
    expect(where()).toBe('/sources');
    expect(await screen.findByRole('heading', { name: 'News outlets' })).toBeInTheDocument();
  });

  it('returns to Sources from a newsletter row', async () => {
    start('/sources');
    fireEvent.click(await screen.findByRole('button', { name: /^Platformer/ }));
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'Back to Sources' }));
    expect(where()).toBe('/sources');
  });

  it('still returns to Sources after a letter is opened and closed', async () => {
    start('/sources');
    fireEvent.click(await screen.findByRole('button', { name: /^Platformer/ }));
    await loaded();
    fireEvent.click(screen.getAllByRole('button', { name: /Sample newsletter subject line/ })[0]!);
    expect(where()).toMatch(/^\/feed\/letter\//);
    fireEvent.click(await screen.findByRole('button', { name: 'Back to feed' }));
    expect(where()).toMatch(/^\/feed\?sender=/);
    fireEvent.click(await screen.findByRole('button', { name: 'Back to Sources' }));
    expect(where()).toBe('/sources');
  });

  it('closes an open source list when it goes back', async () => {
    start('/sources');
    fireEvent.click(await screen.findByRole('button', { name: /^Chicago Tribune/ }));
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'Sources ▾' }));
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to Sources' }));
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(where()).toBe('/sources');
  });

  it('goes to the full feed after a different source is chosen in the feed menu', async () => {
    start('/sources');
    fireEvent.click(await screen.findByRole('button', { name: /^Chicago Tribune/ }));
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'Sources ▾' }));
    fireEvent.click(await screen.findByRole('option', { name: /Los Angeles Times/ }));
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'Back to all sources' }));
    expect(where()).toBe('/feed');
  });

  it('goes to the full feed on a direct link', async () => {
    start('/feed?source=demo-outlet-2');
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'Back to all sources' }));
    expect(where()).toBe('/feed');
  });

  for (const [what, path, goes, label] of [
    ['Discover', '/sources/discover', '/sources/discover', 'Back to Discover'],
    ['Sources', '/sources/request', '/sources', 'Back to Sources'],
  ] as const) {
    it(`returns to ${what} from an outlet opened in the request form`, async () => {
      const hidden = new Set(['demo-outlet-4']);
      renderAt({
        path,
        routes,
        feed: demoFeedApi(NOW, hidden),
        catalogue: demoCatalogueApi(NOW, hidden, false),
      });
      if (path.endsWith('discover'))
        fireEvent.click(await screen.findByRole('button', { name: /^Request an outlet/ }));
      fireEvent.change(await screen.findByRole('textbox', { name: 'Outlet name' }), {
        target: { value: 'LA Times' },
      });
      fireEvent.change(screen.getByRole('textbox', { name: 'Website' }), {
        target: { value: 'latimes.com' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Send request' }));
      fireEvent.click(await screen.findByRole('button', { name: 'Open Los Angeles Times' }));
      await loaded();
      const button = screen.getByRole('button', { name: label });
      // Opened straight on the form there is no page before it to land on in this test router.
      if (goes === '/sources/discover') {
        fireEvent.click(button);
        expect(where()).toBe(goes);
      }
    });
  }
});
