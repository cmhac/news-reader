import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { openAdmin, settle } from '../../tests/admin';
import { where } from '../../tests/app';
import { AdminError, type AdminApi, type AdminSharedStory } from '../data/adminApi';
import { demoAdminApi } from '../data/demoAdmin';

const LAT = '/admin/outlets/demo-outlet-2';
const WAPO = '/admin/outlets/demo-outlet-5';
const HCN = '/admin/outlets/demo-outlet-10';
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const region = (name: string | RegExp) => screen.findByRole('region', { name });
const down = () => Promise.reject(new AdminError('That didn’t work. Nothing changed. Try again.'));
const minutes = (ago: number) => new Date(Date.now() - ago * 60_000).toISOString();

/** The sample outlets with one of them changed. */
const withOutlet = (id: string, over: object): Partial<AdminApi> => ({
  outlets: async () =>
    (await demoAdminApi(new Date()).outlets()).map((o) => (o.id === id ? { ...o, ...over } : o)),
});

describe('Admin: domains (spec 124 US1)', () => {
  it('lists the main domain without Remove, and what is left out', async () => {
    openAdmin(LAT);
    const domains = await region('Domains · 2');
    expect(domains).toHaveTextContent('latimes.comMain domain');
    expect(domains).toHaveTextContent('latimes.com/gamesLeft out');
    expect(within(domains).getAllByRole('button', { name: /^Remove/ })).toHaveLength(1);
    fireEvent.click(within(domains).getByRole('button', { name: 'Remove latimes.com/games' }));
    expect(await region('Domains · 1')).toBeInTheDocument();
    expect(
      screen.getByText('Removed latimes.com/games. Stories already added stay.'),
    ).toBeInTheDocument();
  });

  it('adds a domain and refuses one another outlet has', async () => {
    openAdmin(LAT);
    await region('Domains · 2');
    click('+ Add domain');
    expect(where()).toBe(`${LAT}/domain`);
    const field = await screen.findByLabelText('Domain or section');
    expect(screen.getByRole('button', { name: 'Add domain' })).toBeDisabled();
    fireEvent.change(field, { target: { value: 'chicagotribune.com' } });
    click('Add domain');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /^chicagotribune.com already belongs to Chicago Tribune$/,
    );
    fireEvent.change(field, { target: { value: 'https://latimes.example/story' } });
    click('Add domain');
    expect(await screen.findByText('Domain added')).toBeInTheDocument();
    expect(await region('Domains · 3')).toHaveTextContent('latimes.example/story');
  });

  it('leaves a section out, and Cancel changes nothing', async () => {
    openAdmin(`${LAT}/domain`);
    fireEvent.click(await screen.findByLabelText('Leave out'));
    fireEvent.click(screen.getByLabelText('Belong to Los Angeles Times'));
    fireEvent.click(screen.getByLabelText('Leave out'));
    fireEvent.change(screen.getByLabelText('Domain or section'), {
      target: { value: 'latimes.com/ads' },
    });
    click('Add domain');
    expect(await screen.findByText('Domain left out')).toBeInTheDocument();
    await region('Domains · 3');
    click('+ Add domain');
    await screen.findByLabelText('Domain or section');
    click('Cancel');
    expect(await region('Domains · 3')).toBeInTheDocument();
  });

  it('keeps links to other sites when switched on', async () => {
    openAdmin(LAT);
    const toggle = await screen.findByRole('switch', { name: 'Keep links to other sites' });
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle).toBeChecked());
  });

  it('says when domains do not load or a change is refused', async () => {
    let fail = true;
    const api = demoAdminApi(new Date());
    openAdmin(LAT, {
      api: { domains: (id) => (fail ? down() : api.domains(id)), setKeepOtherSites: down },
    });
    expect(await screen.findByText('Couldn’t load domains')).toBeInTheDocument();
    fail = false;
    click('Try again');
    await region('Domains · 2');
    fireEvent.click(screen.getByRole('switch'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Nothing changed');
  });

  it('says when the outlet is gone or the outlets do not load', async () => {
    openAdmin('/admin/outlets/gone/domain');
    expect(await screen.findByText('That outlet is no longer listed')).toBeInTheDocument();
  });

  it('offers Try again when the outlets do not load', async () => {
    let fail = true;
    const api = demoAdminApi(new Date());
    openAdmin(`${LAT}/domain`, { api: { outlets: () => (fail ? down() : api.outlets()) } });
    const retry = await screen.findByText('Couldn’t load this outlet');
    fail = false;
    fireEvent.click(
      within(retry.closest('.nr-admin__detail') as HTMLElement).getByRole('button', {
        name: 'Try again',
      }),
    );
    expect(await screen.findByLabelText('Domain or section')).toBeInTheDocument();
  });
});

describe('Admin: suggested domains (spec 124 US2)', () => {
  it('flags the outlet, and adds the domain', async () => {
    openAdmin(HCN);
    const card = await screen.findByRole('group', { name: 'Suggested domain youtube.com' });
    expect(card).toHaveTextContent(
      'youtube.com is in 5 of its 40 recent links, all skipped. Is it this outlet’s?',
    );
    fireEvent.click(within(card).getByRole('button', { name: 'Add domain' }));
    expect(await region('Domains · 3')).toHaveTextContent('youtube.com');
    expect(screen.queryByRole('group', { name: /^Suggested/ })).not.toBeInTheDocument();
    expect(
      screen.getByText('Added youtube.com. Its stories arrive within about 10 minutes.'),
    ).toBeInTheDocument();
  });

  it('says which domains were added automatically', async () => {
    openAdmin(HCN);
    expect(await region('Domains · 2')).toHaveTextContent('hcn.orgAdded automatically');
  });

  it('is under Needs attention until it is ignored', async () => {
    openAdmin('/admin/outlets');
    const needs = await region(/^Needs attention/);
    const row = within(needs).getByRole('link', { name: /^High Country News/ });
    expect(row).toHaveTextContent('1 suggested domain');
    expect(row).toHaveTextContent(/1 account · read /);
  });

  it('ignores one', async () => {
    openAdmin(HCN);
    fireEvent.click(await screen.findByRole('button', { name: 'Ignore youtube.com' }));
    expect(await screen.findByText('Ignored youtube.com')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('group', { name: /^Suggested/ })).not.toBeInTheDocument(),
    );
  });

  it('does not say stories are skipped when links to other sites are kept', async () => {
    openAdmin(HCN, { api: withOutlet('demo-outlet-10', { keepOtherSites: true }) });
    const card = await screen.findByRole('group', { name: 'Suggested domain youtube.com' });
    expect(card).toHaveTextContent('40 recent links. Is it this');
  });

  it('offers a new outlet’s doubtful domains unticked, and adds the ticked ones', async () => {
    const addDomain = vi.fn(async () => undefined);
    openAdmin('/admin/outlets/new', { api: { addDomain } });
    fireEvent.change(await screen.findByLabelText('Find the outlet on Bluesky'), {
      target: { value: 'longreads.com' },
    });
    click('Search');
    const box = await screen.findByRole('checkbox', { name: /^newyorker.com/ });
    expect(box).not.toBeChecked();
    expect(box.closest('label')).toHaveTextContent('newyorker.com/magazine6 of 40 links');
    expect(screen.getByText(/Most of its story links go to other sites/)).toBeInTheDocument();
    fireEvent.click(box);
    fireEvent.click(box);
    expect(box).not.toBeChecked();
    fireEvent.click(box);
    fireEvent.change(screen.getByLabelText('Short name (can’t change later)'), {
      target: { value: 'longreads-2' },
    });
    click('Add outlet');
    await waitFor(() => expect(where()).toMatch(/^\/admin\/outlets\/demo-outlet-\d+$/));
    expect(addDomain).toHaveBeenCalledWith(
      expect.stringMatching(/^demo-outlet-/),
      'newyorker.com/magazine',
      true,
      true,
    );
  });

  it('ticks a clear domain, and an unticked one is not added later', async () => {
    const addDomain = vi.fn(async () => undefined);
    const ignoreDomain = vi.fn(async () => undefined);
    openAdmin('/admin/outlets/new', { api: { addDomain, ignoreDomain } });
    fireEvent.change(await screen.findByLabelText('Find the outlet on Bluesky'), {
      target: { value: 'thebaltimorebanner.com' },
    });
    click('Search');
    const box = await screen.findByRole('checkbox', { name: /^thebanner.com/ });
    expect(box).toBeChecked();
    expect(screen.queryByText(/Most of its story links go to other sites/)).toBeNull();
    fireEvent.click(box);
    expect(screen.getByText(/Most of its story links go to other sites/)).toBeInTheDocument();
    click('Add outlet');
    await waitFor(() => expect(where()).toMatch(/^\/admin\/outlets\/demo-outlet-\d+$/));
    expect(addDomain).not.toHaveBeenCalled();
    expect(ignoreDomain).toHaveBeenCalledWith(
      expect.stringMatching(/^demo-outlet-/),
      'thebanner.com',
    );
  });
});

describe('Admin: shared links (spec 124 US3 to US5)', () => {
  it('opens from the outlet with how many stories it brings', async () => {
    openAdmin(LAT);
    const link = await screen.findByRole('link', { name: /^Stories people share/ });
    await waitFor(() => expect(link).toHaveTextContent('Added at 3 people · 4.4 stories a day'));
    fireEvent.click(link);
    expect(await screen.findByRole('heading', { name: 'Shared links' })).toBeInTheDocument();
    expect(where()).toBe(`${LAT}/shared`);
  });

  it('leaves the number out when it does not load', async () => {
    openAdmin(LAT, { api: { sharedCounts: down } });
    const link = await screen.findByRole('link', { name: /^Stories people share/ });
    await settle();
    expect(link).toHaveTextContent(/Added at 3 people›$/);
  });

  it('lists what was added, and offers no way to turn it off', async () => {
    openAdmin(`${LAT}/shared`);
    const list = await region('Added · 31');
    expect(screen.queryByRole('group', { name: 'Shared links' })).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(within(list).getAllByRole('listitem')).toHaveLength(20);
    fireEvent.click(within(list).getByRole('button', { name: 'Show more' }));
    expect(within(list).getAllByRole('listitem')).toHaveLength(31);
  });

  it('changes how many people it takes at once, and keeps what was added', async () => {
    openAdmin(`${LAT}/shared`);
    await region('Added · 31');
    const ten = screen.getByRole('radio', { name: /^10 people ?1.4 stories a day/ });
    expect(screen.getByRole('radio', { name: /^3 people/ })).toBeChecked();
    fireEvent.click(ten);
    expect(ten).toBeChecked();
    await waitFor(() => expect(ten).toBeEnabled());
    expect(ten).toBeChecked();
    expect(screen.getByRole('region', { name: 'Added · 31' })).toBeInTheDocument();
  });

  it('says when nothing was added yet', async () => {
    openAdmin(`${WAPO}/shared`, { api: { sharedStories: async () => [] } });
    expect(await screen.findByText('No stories added yet')).toBeInTheDocument();
  });

  it('removes an added story after asking', async () => {
    openAdmin(`${WAPO}/shared`);
    const list = await region('Added · 31');
    const [first] = within(list).getAllByRole('button', { name: /^Remove/ });
    fireEvent.click(first!);
    const sheet = await screen.findByRole('alertdialog', { name: 'Remove this story?' });
    expect(sheet).toHaveTextContent(
      'This deletes it for every reader. It comes back only if The Washington Post posts it.',
    );
    fireEvent.click(within(sheet).getByRole('button', { name: 'Cancel' }));
    fireEvent.click(first!);
    click('Remove story');
    expect(await region('Added · 30')).toBeInTheDocument();
    expect(screen.getByText('Story removed')).toBeInTheDocument();
  });

  it('keeps the sheet open when a story cannot be removed', async () => {
    openAdmin(`${WAPO}/shared`, { api: { removeSharedStory: down } });
    const list = await region('Added · 31');
    fireEvent.click(within(list).getAllByRole('button', { name: /^Remove/ })[0]!);
    click('Remove story');
    expect(await screen.findByRole('alert')).toHaveTextContent('Nothing changed');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('says the list holds the newest 200', async () => {
    const story: AdminSharedStory = {
      id: 's',
      title: 'Budget passes',
      url: 'https://x.test/a',
      people: 3,
      firstSharedAt: minutes(5),
    };
    openAdmin(`${WAPO}/shared`, {
      api: {
        sharedStories: async () =>
          Array.from({ length: 200 }, (_, i) => ({ ...story, id: `s${i}` })),
      },
    });
    expect(await region('Added · last 200')).toBeInTheDocument();
  });

  it('says when it does not load or save', async () => {
    let fail = true;
    const api = demoAdminApi(new Date());
    openAdmin(`${LAT}/shared`, {
      api: {
        sharedStories: (id) => (fail ? down() : api.sharedStories(id)),
        setShareMinimum: down,
      },
    });
    expect(await screen.findByText('Couldn’t load shared links')).toBeInTheDocument();
    fail = false;
    click('Try again');
    await region('Added · 31');
    fireEvent.click(screen.getByRole('radio', { name: /^5 people/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Nothing changed');
    expect(screen.getByRole('radio', { name: /^3 people/ })).toBeChecked();
  });

  it('ignores an answer that arrives after a newer one', async () => {
    let answer: (v: AdminSharedStory[]) => void = () => undefined;
    let refuse: (e: Error) => void = () => undefined;
    const { unmount } = openAdmin(`${LAT}/shared`, {
      api: { sharedStories: () => new Promise((r) => (answer = r)) },
    });
    await settle();
    unmount();
    answer([]);
    const second = openAdmin(`${LAT}/shared`, {
      api: { sharedStories: () => new Promise((_, r) => (refuse = r)) },
    });
    await settle();
    second.unmount();
    refuse(new Error('late'));
    await settle();
    expect(screen.queryByText('Couldn’t load shared links')).toBeNull();
  });
});

describe('Admin: whether shared links are read (spec 124 US5)', () => {
  it('says once when they have not been read for an hour', async () => {
    const reading = { neededSince: minutes(600), lastOkAt: minutes(90) };
    openAdmin('/admin/outlets', { api: { sharedReading: async () => reading } });
    expect(
      await screen.findByText(/^Shared links haven’t been read since .*\. Next try within 10/),
    ).toHaveTextContent('See runs');
  });

  it('shows the outlets when nobody can say', async () => {
    openAdmin('/admin/outlets', { api: { sharedReading: down } });
    expect(await region(/^All outlets/)).toHaveTextContent('Los Angeles Times');
    expect(screen.queryByText(/haven’t been read/)).toBeNull();
  });

  it('shows what a pass did, and what it missed', async () => {
    openAdmin('/admin/runs/run-1');
    const card = await region('Shared links');
    expect(card).toHaveTextContent('OK');
    expect(card).toHaveTextContent(
      '20,981 posts read · 214 links matched · 4 stories added · 12.1 s',
    );
  });

  it('drops a pass that loads after it was left', async () => {
    let answer = (_: null) => {};
    const late = new Promise<null>((resolve) => (answer = resolve));
    const { unmount } = openAdmin('/admin/runs/run-1', { api: { runShares: () => late } });
    await settle();
    unmount();
    answer(null);
    await late;
    expect(screen.queryByText('All of Bluesky')).toBeNull();
  });

  it('shows a failed read with its gap', async () => {
    const shares = {
      ok: false,
      postsRead: 1,
      linksMatched: 1,
      storiesAdded: 1,
      gapFrom: minutes(200),
      gapTo: minutes(100),
      latencyMs: 900,
      error: 'SHARER_KEY is not set',
    };
    openAdmin('/admin/runs/run-1', { api: { runShares: async () => shares } });
    const card = await region('Shared links');
    expect(card).toHaveTextContent('⚠ Failed');
    expect(card).toHaveTextContent('1 post read · 1 link matched · 1 story added · 0.9 s');
    expect(card).toHaveTextContent(/Not read: .* to /);
    expect(card).toHaveTextContent('SHARER_KEY is not set');
  });
});
