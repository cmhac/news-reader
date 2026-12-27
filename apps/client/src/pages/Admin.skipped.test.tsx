import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { openAdmin, settle } from '../../tests/admin';
import type { AdminAccount } from '../data/adminApi';
import { demoAdminApi } from '../data/demoAdmin';

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const card = (handle: string) => screen.findByRole('group', { name: `@${handle}` });

/** The sample accounts with one of them changed. */
const withAccount = (id: string, change: Partial<AdminAccount>) => {
  const demo = demoAdminApi(new Date());
  return {
    accounts: async () =>
      (await demo.accounts()).map((a) => (a.id === id ? { ...a, ...change } : a)),
  };
};

describe('Admin: skipped stories (spec 123 US3)', () => {
  it('marks the outlet in the list', async () => {
    openAdmin('/admin/outlets');
    const needs = await screen.findByRole('region', { name: /^Needs attention/ });
    expect(within(needs).getByRole('link', { name: /^Grist/ })).toHaveTextContent(
      /read .*Most stories skipped/,
    );
  });

  it('asks for another check of a short-link service', async () => {
    openAdmin('/admin/outlets/demo-outlet-8');
    const grist = await card('grist.org');
    expect(grist).toHaveTextContent(
      '12 of 12 story links skipped this week. Couldn’t confirm that dlvr.it leads to grist.org.',
    );
    click('Check again');
    await waitFor(() =>
      expect(within(grist).getByRole('status')).toHaveTextContent(
        'Checking dlvr.it within 10 minutes',
      ),
    );
    expect(screen.queryByRole('button', { name: 'Check again' })).toBeNull();
    expect(grist).toHaveTextContent('12 of 12 story links skipped this week');
  });

  it('says when the check could not be saved, and can try again', async () => {
    const demo = demoAdminApi(new Date());
    const checkShortLink = vi.fn(demo.checkShortLink).mockRejectedValueOnce(new Error('offline'));
    openAdmin('/admin/outlets/demo-outlet-8', { api: { ...demo, checkShortLink } });
    await card('grist.org');
    click('Check again');
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t save. Try again.');
    click('Check again');
    expect(await screen.findByText('Checking dlvr.it within 10 minutes')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(checkShortLink).toHaveBeenCalledWith('demo-outlet-8', 'dlvr.it');
  });

  it('names the other sites, with no check to offer', async () => {
    openAdmin('/admin/outlets/demo-outlet-9');
    expect(await card('longreads.com')).toHaveTextContent(
      '6 of 6 story links skipped this week. Most go to other sites, such as newyorker.com.',
    );
    expect(screen.queryByRole('button', { name: 'Check again' })).toBeNull();
  });

  it.each([
    ['a failing account', { failures: 1 }],
    ['a paused account', { active: false }],
    ['a moved account', { handleMovedSince: '2026-12-27T10:00:00Z' }],
    ['an account with few skips', { linksSkipped: 6 }],
  ])('leaves the warning out for %s', async (_name, change) => {
    openAdmin('/admin/outlets/demo-outlet-8', { api: withAccount('acc-8', change) });
    expect(await card('grist.org')).not.toHaveTextContent('skipped this week');
  });

  it('leaves the warning out for a paused outlet', async () => {
    openAdmin('/admin/outlets/demo-outlet-8');
    await card('grist.org');
    click('Pause outlet');
    await waitFor(async () =>
      expect(await card('grist.org')).not.toHaveTextContent('skipped this week'),
    );
  });

  it('lists the short links an outlet uses, only when there are some', async () => {
    openAdmin('/admin/outlets/demo-outlet-5');
    expect((await screen.findByText('Short links')).nextElementSibling).toHaveTextContent(
      'wapo.st',
    );
  });

  it('shows no Short links line without any', async () => {
    openAdmin('/admin/outlets/demo-outlet-8');
    await card('grist.org');
    expect(screen.queryByText('Short links')).toBeNull();
  });
});

describe('Admin: the note before adding an outlet (spec 123 US4)', () => {
  const lookUp = async (handle: string, api = {}) => {
    openAdmin('/admin/outlets/new', { api });
    fireEvent.change(await screen.findByLabelText('Find the outlet on Bluesky'), {
      target: { value: handle },
    });
    click('Search');
    await settle();
    return screen.getByRole('region', { name: 'Recent activity' });
  };

  it('names a new short-link service', async () => {
    expect(await lookUp('grist.org')).toHaveTextContent(
      '38 of 40 story links use dlvr.it, which is new to News reader. It’s checked after you add the outlet.',
    );
  });

  it('says most links go to other sites, until the domain is corrected', async () => {
    const recent = await lookUp('longreads.com');
    expect(recent).toHaveTextContent(
      'Most of its story links go to other sites, so they’ll be skipped',
    );
    fireEvent.change(screen.getByLabelText('Web domain'), { target: { value: 'newyorker.com' } });
    expect(recent).not.toHaveTextContent('will be skipped');
    expect(recent).not.toHaveTextContent('other sites');
  });

  it('says nothing for an ordinary outlet, or when the services could not load', async () => {
    expect(await lookUp('houstonchronicle.com')).not.toHaveTextContent('story links');
  });

  it('leaves the note out when the services could not load', async () => {
    const recent = await lookUp('grist.org', {
      shortLinkServices: () => Promise.reject(new Error('offline')),
    });
    expect(recent).toHaveTextContent('40 of its last 50 posts link to a story');
    expect(recent).not.toHaveTextContent('dlvr.it');
  });
});
