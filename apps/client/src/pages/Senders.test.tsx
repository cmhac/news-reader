import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { NOW, reader, renderAt, where } from '../../tests/app';
import { demoNewsletterApi } from '../data/demoApi';
import { DEMO_SENDERS } from '../data/demoData';
import { FeedError } from '../data/feedApi';
import type { NewsletterApi } from '../data/sendersApi';
import { AFTER_SIGN_IN, AppStateProvider } from '../shell/AppContext';
import { AppShell } from '../shell/AppShell';
import { setWide } from '../test-setup';
import { OldSendersAddress, SENDERS_PATH, Senders } from './Senders';
import { Sources } from './Sources';

const CONNECTED = {
  email: 'reader@example.com',
  connectedAt: '2026-12-08T12:00:00Z',
  needsReconnectSince: null,
};

const routes = (
  <>
    <Route
      path="/sources/senders"
      element={
        <AppShell>
          <Senders />
        </AppShell>
      }
    />
    <Route
      path="/sources"
      element={
        <AppShell>
          <Sources />
        </AppShell>
      }
    />
    <Route path="/settings/senders" element={<OldSendersAddress />} />
  </>
);

const open = (
  path = '/sources/senders',
  senders: NewsletterApi = demoNewsletterApi(NOW),
  r = reader({ connection: CONNECTED }),
) => renderAt({ path, routes, senders, reader: r });

const list = () => screen.getByRole('tabpanel');
const message = () => document.querySelector('.nr-undo');

describe('Senders', () => {
  it('lists waiting senders newest first with reason and first seen, and counts each group', async () => {
    open();
    expect(screen.getByRole('status', { name: 'Loading senders' })).toBeInTheDocument();
    expect(await screen.findByRole('tab', { name: 'Waiting 12' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tab', { name: 'Approved 2' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Rejected 1' })).toBeInTheDocument();
    const rows = within(list()).getAllByRole('listitem');
    expect(rows).toHaveLength(12);
    expect(rows[0]).toHaveTextContent('Platformer Weekend');
    expect(rows[0]).toHaveTextContent('casey@platformer-weekend.news');
    expect(rows[0]).toHaveTextContent('Substack');
    expect(rows[6]).toHaveTextContent('updates@render.com');
    expect(screen.getByRole('link', { name: /Sources/ })).toHaveAttribute('href', '/sources');
    expect(await screen.findByRole('button', { name: 'Sources 12 senders waiting' })).toBeVisible();
  });

  it('approves and rejects with Undo, and the badge follows at once', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve Platformer Weekend' }));
    expect(message()).toHaveTextContent(/Platformer Weekend approved\. Its newsletters/);
    expect(screen.getByRole('tab', { name: 'Waiting 11' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sources 11 senders waiting' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reject PBS' }));
    expect(message()).toHaveTextContent('PBS rejected.');
    expect(screen.getByRole('tab', { name: 'Rejected 2' })).toBeInTheDocument();
  });

  it('asks before rejecting all waiting, then offers Undo; Cancel and Escape leave them', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Reject all waiting' }));
    let dialog = screen.getByRole('alertdialog', { name: 'Reject all 12 waiting senders?' });
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reject all waiting' }));
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reject all waiting' }));
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Enter' });
    dialog = screen.getByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject 12' }));
    expect(message()).toHaveTextContent('12 senders rejected');
    expect(await screen.findByText('No senders waiting.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
  });

  it('names one waiting sender in the dialog', async () => {
    const api = demoNewsletterApi(NOW);
    const one: NewsletterApi = {
      ...api,
      list: async () => (await api.list()).filter((s) => s.id === 'demo-waiting-1'),
    };
    open('/sources/senders', one);
    fireEvent.click(await screen.findByRole('button', { name: 'Reject all waiting' }));
    expect(screen.getByRole('alertdialog', { name: 'Reject all 1 waiting sender?' })).toBeVisible();
  });

  it('shows approved senders with stored counts and the image switch, and asks before deleting', async () => {
    const api = demoNewsletterApi(NOW);
    const counted: NewsletterApi = {
      ...api,
      storedCounts: async () => ({ [DEMO_SENDERS[0].id]: 1, [DEMO_SENDERS[1].id]: 7 }),
    };
    const save = vi.spyOn(counted, 'setAlwaysLoad');
    open('/sources/senders?group=approved', counted);
    expect(await screen.findByRole('tab', { name: 'Approved 2' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(await within(list()).findByText('1 stored newsletter')).toBeInTheDocument();
    expect(within(list()).getByText('7 stored newsletters')).toBeInTheDocument();
    const platformer = within(list()).getByRole('group', { name: DEMO_SENDERS[0].name });
    fireEvent.click(within(platformer).getByRole('switch', { name: 'Always load images' }));
    expect(save).toHaveBeenCalledWith(DEMO_SENDERS[0].id, true);
    expect(within(platformer).getByRole('switch')).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('button', { name: `Reject ${DEMO_SENDERS[1].name}` }));
    const dialog = screen.getByRole('alertdialog', { name: `Reject ${DEMO_SENDERS[1].name}?` });
    expect(dialog).toHaveTextContent('Its 7 stored newsletters will be deleted');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject and delete 7' }));
    expect(
      await screen.findByText(`${DEMO_SENDERS[1].name} rejected. 7 newsletters deleted.`),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: `Reject ${DEMO_SENDERS[0].name}` }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Its 1 stored newsletter will be');
  });

  it('shows Counting, never a false zero, before the counts arrive', async () => {
    const api = demoNewsletterApi(NOW);
    open('/sources/senders?group=approved', { ...api, storedCounts: () => new Promise(() => {}) });
    const panel = await screen.findByRole('tabpanel');
    expect((await within(panel).findAllByText('Counting stored newsletters…')).length).toBe(2);
    expect(within(panel).queryByText('0 stored newsletters')).toBeNull();
    fireEvent.click(within(panel).getByRole('button', { name: `Reject ${DEMO_SENDERS[0].name}` }));
    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveTextContent('Its stored newsletters will be deleted');
    expect(within(dialog).getByRole('button', { name: 'Reject and delete' })).toBeInTheDocument();
  });

  it('switches groups with the tabs, keeping the group in the address', async () => {
    open();
    fireEvent.click(await screen.findByRole('tab', { name: 'Rejected 1' }));
    expect(where()).toBe('/sources/senders?group=rejected');
    expect(within(list()).getByText('Example Shop Deals')).toBeInTheDocument();
    expect(screen.getByText(/brings back its newsletters from the last 30 days/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Approve Example Shop Deals' }));
    expect(message()).toHaveTextContent('Example Shop Deals approved.');
    expect(await screen.findByText('No rejected senders.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Waiting 12' }));
    expect(where()).toBe('/sources/senders');
  });

  it('says when a group is empty', async () => {
    const api = demoNewsletterApi(NOW);
    open('/sources/senders?group=approved', { ...api, list: async () => [] });
    expect(await screen.findByText('No approved senders.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Waiting 0' }));
    expect(screen.getByText('No senders waiting.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reject all waiting' })).toBeNull();
  });

  it('says when the list did not load, offline or not, and tries again', async () => {
    const api = demoNewsletterApi(NOW);
    const list = vi
      .fn<NewsletterApi['list']>()
      .mockRejectedValueOnce(new FeedError('Failed to fetch', true))
      .mockRejectedValueOnce(new Error('boom'))
      .mockImplementation(() => api.list());
    open('/sources/senders', { ...api, list });
    expect(await screen.findByText('Senders did not load.')).toBeInTheDocument();
    expect(screen.getByText(/You are offline/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(/The server did not answer/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
  });

  it('says when a change was not saved', async () => {
    const api = demoNewsletterApi(NOW);
    open('/sources/senders', { ...api, decide: () => Promise.reject(new Error('no')) });
    fireEvent.click(await screen.findByRole('button', { name: 'Approve PBS' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That change was not saved.');
    expect(screen.getByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
  });

  it('explains how to connect when Gmail is not connected, and comes back here', async () => {
    const r = reader();
    open('/sources/senders', demoNewsletterApi(NOW), r);
    expect(screen.getByText('Newsletters come from your Gmail.')).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Connect Gmail' }));
    expect(sessionStorage.getItem(AFTER_SIGN_IN)).toBe('/sources/senders');
    expect(r.connect).toHaveBeenCalled();
  });

  it('keeps the list when Google stopped the connection, with a way to reconnect', async () => {
    const r = reader({ connection: { ...CONNECTED, needsReconnectSince: '2026-12-10T10:00:00Z' } });
    open('/sources/senders', demoNewsletterApi(NOW), r);
    expect(screen.getByRole('alert')).toHaveTextContent('Google stopped the Gmail connection.');
    expect(await screen.findByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Connect Gmail' }));
    expect(r.connect).toHaveBeenCalled();
  });

  it('has no back link beside the desktop sidebar', async () => {
    setWide(true);
    open();
    expect(await screen.findByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Sources/ })).toBeNull();
  });

  it('sends the old Settings address to the new one, group kept', async () => {
    open('/settings/senders?group=approved');
    expect(await screen.findByRole('tab', { name: 'Approved 2' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(where()).toBe(`${SENDERS_PATH}?group=approved`);
  });

  it('goes back to Sources, where the senders row opens the screen again', async () => {
    open();
    fireEvent.click(await screen.findByRole('link', { name: /Sources/ }));
    fireEvent.click(await screen.findByRole('link', { name: 'Newsletter senders 12 waiting' }));
    expect(await screen.findByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
    expect(where()).toBe(SENDERS_PATH);
  });

  it('shows nothing without a ready app', () => {
    render(
      <AppStateProvider value={{ kind: 'error', message: 'x' }}>
        <MemoryRouter>
          <Senders />
        </MemoryRouter>
      </AppStateProvider>,
    );
    expect(screen.queryByRole('heading')).toBeNull();
  });
});
