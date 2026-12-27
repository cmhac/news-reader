import { cleanup, fireEvent, screen } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { openAdmin } from '../../tests/admin';
import { renderAt, where } from '../../tests/app';
import { RequestCountContext } from '../shell/useRequestCount';
import { Settings } from './Settings';

const open = (admin: boolean, count = 0) =>
  renderAt({
    path: '/settings',
    admin,
    routes: (
      <Route
        path="*"
        element={
          <RequestCountContext.Provider value={{ count, set: () => undefined }}>
            <Settings />
          </RequestCountContext.Provider>
        }
      />
    ),
  });

afterEach(cleanup);

describe('Settings and Admin (spec 133)', () => {
  it('opens Admin from the button at the title', () => {
    open(true);
    fireEvent.click(screen.getByRole('button', { name: 'Admin' }));
    expect(where()).toBe('/admin');
  });

  it('names the waiting requests on the button', () => {
    open(true, 2);
    expect(screen.getByRole('button', { name: 'Admin 2 outlet requests waiting' })).toBeVisible();
    cleanup();
    open(true, 1);
    expect(screen.getByRole('button', { name: 'Admin 1 outlet request waiting' })).toBeVisible();
  });

  it('gives readers no button and no extra row', () => {
    open(false);
    expect(screen.queryByRole('button', { name: /^Admin/ })).toBeNull();
    const title = screen.getByRole('heading', { level: 1, name: 'Settings' });
    expect(title.parentElement).toHaveClass('nr-page');
  });

  it('goes back to Settings from Admin', async () => {
    openAdmin('/admin');
    fireEvent.click(await screen.findByRole('button', { name: 'Back to Settings' }));
    expect(where()).toBe('/settings');
  });
});
