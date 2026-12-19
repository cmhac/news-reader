import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { openAdmin, settle } from '../../tests/admin';
import { where } from '../../tests/app';
import { DirectoryError, type AccountResult, type SearchPage } from '../data/bluesky';
import { demoAdminApi } from '../data/demoAdmin';

// Spec 106: find an outlet's Bluesky account by name, see who verified it, view its profile.

const openLink = vi.hoisted(() => vi.fn(async () => true));
vi.mock('../native/openLink', () => ({ openLink }));

const LABEL = 'Find the outlet on Bluesky';
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

const search = async (text: string) => {
  type(LABEL, text);
  click('Search');
  await settle();
};
const results = () => screen.getByRole('region', { name: /^Bluesky accounts · \d+$/ });
const rows = () => within(results()).getAllByRole('listitem');

describe('Admin: search Bluesky accounts by name', () => {
  it('asks for a name, a handle or a link', async () => {
    openAdmin('/admin/outlets/new');
    const box = await screen.findByLabelText(LABEL);
    expect(box).toHaveAccessibleDescription(
      'A publication’s name, a handle, @handle or bsky.app profile link.',
    );
    expect(screen.getByRole('button', { name: 'Search' })).toBeDisabled();
    expect(
      screen.getByText(
        'Search for its Bluesky account by name. Nothing is stored until you add it.',
      ),
    ).toBeInTheDocument();
  });

  it('lists matching accounts in Bluesky’s order with followers, bio and who verified them', async () => {
    openAdmin('/admin/outlets/new');
    await screen.findByLabelText(LABEL);
    await search('Boston Globe');
    expect(results()).toHaveAccessibleName('Bluesky accounts · 3');
    const [globe, sports, copy] = rows();
    expect(globe).toHaveTextContent('The Boston Globe');
    expect(globe).toHaveTextContent('@bostonglobe.com · 312,000 followers');
    expect(globe).toHaveTextContent('Verified by Bluesky');
    expect(globe).toHaveTextContent('Trusted verifier');
    expect(globe).toHaveTextContent('Breaking news, analysis and investigations');
    expect(sports).toHaveTextContent('Verified by The Boston Globe');
    expect(sports).not.toHaveTextContent('Trusted verifier');
    expect(copy).toHaveTextContent('@bostonglobenews.bsky.social · 140 followers');
    expect(copy).not.toHaveTextContent('Verified');
    // The check mark is decoration: the words say it.
    expect(globe!.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(
      within(globe!).getByRole('button', { name: 'Profile for @bostonglobe.com' }),
    ).toHaveTextContent('Profile');
    expect(
      within(globe!).getByRole('button', { name: 'Choose @bostonglobe.com' }),
    ).toHaveTextContent('Choose');
  });

  it('marks a check that is no longer valid, and an account already listed', async () => {
    openAdmin('/admin/outlets/new');
    await screen.findByLabelText(LABEL);
    await search('athletic');
    expect(rows()[0]).toHaveTextContent('⚠ Check no longer valid');
    expect(rows()[0]).toHaveTextContent('Trusted verifier');
    expect(rows()[0]).not.toHaveTextContent('Verified by');
    await search('tampa');
    expect(rows()[0]).toHaveTextContent('Listed under Tampa Bay Times');
  });

  it('chooses an account and goes on as if its handle had been typed', async () => {
    openAdmin('/admin/outlets/new');
    await screen.findByLabelText(LABEL);
    await search('Boston Globe');
    click('Choose @bostonglobe.com');
    await settle();
    const found = screen.getByRole('group', { name: 'Bluesky account' });
    expect(found).toHaveTextContent('The Boston Globe');
    expect(found).toHaveTextContent('Verified by Bluesky');
    expect(found).toHaveTextContent('New outlet');
    expect(screen.queryByRole('region', { name: /Bluesky accounts/ })).toBeNull();
    expect(screen.getByText('40 of its last 50 posts link a story.')).toBeInTheDocument();
    expect(screen.getByLabelText('Outlet name')).toHaveValue('The Boston Globe');
    // Back to the same list, with no new search.
    click('‹ Back to results');
    expect(rows()).toHaveLength(3);
    expect(screen.queryByRole('group', { name: 'Bluesky account' })).toBeNull();
    click('Choose @bostonglobe.com');
    await settle();
    click('Add outlet');
    expect(
      await screen.findByText('The Boston Globe is added. The next pass reads it.'),
    ).toBeInTheDocument();
  });

  it('starts over with a new search', async () => {
    openAdmin('/admin/outlets/new');
    await screen.findByLabelText(LABEL);
    await search('Boston Globe');
    click('Choose @globesports.bsky.social');
    await settle();
    await search('athletic');
    expect(screen.queryByRole('group', { name: 'Bluesky account' })).toBeNull();
    expect(rows()).toHaveLength(1);
  });

  it('adds a chosen account to an existing outlet without filling in details', async () => {
    openAdmin('/admin/outlets/demo-outlet-6/account');
    await screen.findByLabelText(LABEL);
    await search('Boston Globe');
    click('Choose @globesports.bsky.social');
    await settle();
    expect(screen.getByRole('group', { name: 'Bluesky account' })).toHaveTextContent(
      'Adds to: Houston Chronicle',
    );
    expect(screen.queryByLabelText('Outlet name')).toBeNull();
  });

  it('says when nothing matched, or Bluesky is out of reach', async () => {
    openAdmin('/admin/outlets/new');
    await screen.findByLabelText(LABEL);
    await search('zzz nothing here');
    expect(results()).toHaveAccessibleName('Bluesky accounts · 0');
    expect(results()).toHaveTextContent(
      'No Bluesky accounts matched “zzz nothing here”. Try a shorter name, or the outlet’s web domain.',
    );
    await search('offline');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Bluesky could not be reached. Try again in a minute.',
    );
    expect(screen.queryByRole('region', { name: /Bluesky accounts/ })).toBeNull();
  });

  it('shows more results a page at a time', async () => {
    openAdmin('/admin/outlets/new');
    await screen.findByLabelText(LABEL);
    await search('local news');
    expect(rows()).toHaveLength(25);
    click('Show more');
    await settle();
    expect(rows()).toHaveLength(30);
    expect(results()).toHaveAccessibleName('Bluesky accounts · 30');
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
  });

  it('keeps the list when the next page fails, and skips repeats', async () => {
    const demo = demoAdminApi(new Date());
    const first = await demo.search('local news');
    let fail = true;
    openAdmin('/admin/outlets/new', {
      api: {
        search: async (q, cursor) => {
          if (!cursor) return first;
          if (fail) throw new DirectoryError('unreachable');
          return { accounts: first.accounts.slice(0, 2), cursor: null };
        },
      },
    });
    await screen.findByLabelText(LABEL);
    await search('local news');
    click('Show more');
    await settle();
    expect(rows()).toHaveLength(25);
    expect(screen.getByRole('alert')).toHaveTextContent('Bluesky could not be reached.');
    fail = false;
    click('Show more');
    await settle();
    expect(rows()).toHaveLength(25);
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
  });

  it('shows only the newest search’s answer', async () => {
    const demo = demoAdminApi(new Date());
    let release: (page: SearchPage) => void = () => undefined;
    openAdmin('/admin/outlets/new', {
      api: {
        search: (q) =>
          q === 'slow'
            ? new Promise<SearchPage>((resolve) => {
                release = resolve;
              })
            : demo.search(q),
      },
    });
    await screen.findByLabelText(LABEL);
    type(LABEL, 'slow');
    click('Search');
    expect(screen.getByRole('button', { name: 'Searching…' })).toBeDisabled();
    await settle();
    type(LABEL, 'athletic');
    fireEvent.submit(screen.getByLabelText(LABEL).closest('form')!);
    await settle();
    release(await demo.search('Boston Globe'));
    await settle();
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toHaveTextContent('The Athletic');
  });

  it('says plainly when a search fails for another reason', async () => {
    openAdmin('/admin/outlets/new', {
      api: { search: () => Promise.reject(new Error('boom')) },
    });
    await screen.findByLabelText(LABEL);
    await search('Boston Globe');
    expect(screen.getByRole('alert')).toHaveTextContent('Bluesky could not be reached. Try again.');
  });

  it('lists an account with no picture, name, bio or count', async () => {
    const bare: AccountResult = {
      did: 'did:plc:bare',
      handle: 'bare.example',
      displayName: null,
      avatar: 'https://cdn.example/bare.jpg',
      bio: null,
      followers: null,
      verification: { status: 'none', trusted: false, by: [] },
    };
    const { container } = openAdmin('/admin/outlets/new', {
      api: {
        search: async () => ({
          accounts: [bare, { ...bare, did: 'did:plc:bare2', avatar: null }],
          cursor: null,
        }),
      },
    });
    await screen.findByLabelText(LABEL);
    await search('bare');
    expect(rows()[0]).toHaveTextContent(/^bare\.example@bare\.example/);
    expect(rows()[0]).not.toHaveTextContent('followers');
    expect(container.querySelector('img.nr-admin-result__avatar')).toHaveAttribute(
      'src',
      'https://cdn.example/bare.jpg',
    );
  });
});

describe('Admin: an account’s whole profile', () => {
  it('shows the profile inside Admin and goes back to the same list', async () => {
    const search = vi.fn(demoAdminApi(new Date()).search);
    openAdmin('/admin/outlets/new', { api: { search } });
    await screen.findByLabelText(LABEL);
    type(LABEL, 'athletic');
    click('Search');
    await settle();
    click('Profile for @theathletic.com');
    await settle();
    expect(screen.queryByRole('region', { name: /Bluesky accounts/ })).toBeNull();
    const profile = screen.getByRole('region', { name: 'The Athletic' });
    expect(profile).toHaveTextContent('@theathletic.com');
    expect(profile).toHaveTextContent('404,000 followers');
    expect(profile).toHaveTextContent('184 following');
    expect(profile).toHaveTextContent('2,040 posts');
    expect(profile).toHaveTextContent('Joined May 2023');
    expect(profile).toHaveTextContent('Sports journalism from The New York Times.');
    const verification = within(profile).getByRole('region', { name: 'Verification' });
    expect(verification).toHaveTextContent(
      'Bluesky · granted Apr 21, 2025 · Bluesky marks it no longer valid',
    );
    expect(verification).toHaveTextContent(
      'Trusted verifier · Bluesky lets this account verify others',
    );
    const posts = within(profile).getByRole('region', { name: 'Recent posts' });
    const items = within(posts).getAllByRole('listitem');
    expect(items).toHaveLength(20);
    expect(items[0]).toHaveTextContent('Reposted');
    expect(items[1]).toHaveTextContent('Our newsroom is hiring.');
    expect(items[2]).toHaveTextContent('theathletic.com');
    expect(items[2]).toHaveTextContent('likes');
    click('Open on Bluesky');
    expect(openLink).toHaveBeenCalledWith('https://bsky.app/profile/theathletic.com');
    click('‹ Back to results');
    expect(rows()).toHaveLength(1);
    expect(search).toHaveBeenCalledTimes(1);
  });

  it('chooses the account from its profile', async () => {
    openAdmin('/admin/outlets/new');
    await screen.findByLabelText(LABEL);
    await search('Boston Globe');
    click('Profile for @globesports.bsky.social');
    await settle();
    const verification = screen.getByRole('region', { name: 'Verification' });
    expect(verification).toHaveTextContent('The Boston Globe · granted Jun 2, 2025 · valid');
    click('Choose this account');
    await settle();
    expect(screen.getByRole('group', { name: 'Bluesky account' })).toHaveTextContent(
      'Boston Globe Sports',
    );
  });

  it('says when an account has no verification, no posts or its posts did not load', async () => {
    const demo = demoAdminApi(new Date());
    let recent: 'none' | 'failed' = 'none';
    openAdmin('/admin/outlets/new', {
      api: {
        profile: async (did) => ({
          ...(await demo.profile(did)),
          recent: recent === 'none' ? [] : null,
          banner: 'https://cdn.example/banner.jpg',
          avatar: 'https://cdn.example/avatar.jpg',
          followers: null,
          following: null,
          posts: null,
          joinedAt: null,
          bio: null,
          displayName: null,
        }),
      },
    });
    await screen.findByLabelText(LABEL);
    await search('Boston Globe');
    click('Profile for @bostonglobenews.bsky.social');
    await settle();
    const profile = screen.getByRole('region', { name: 'bostonglobenews.bsky.social' });
    expect(profile).toHaveTextContent('Bluesky shows no verification for this account.');
    expect(profile).toHaveTextContent('No posts yet.');
    expect(profile).not.toHaveTextContent('followers');
    expect(profile).not.toHaveTextContent('Joined');
    expect(profile.querySelector('img.nr-admin-profile__banner')).toHaveAttribute(
      'src',
      'https://cdn.example/banner.jpg',
    );
    click('‹ Back to results');
    recent = 'failed';
    click('Profile for @bostonglobenews.bsky.social');
    await settle();
    expect(screen.getByText('Bluesky did not show its recent posts.')).toBeInTheDocument();
  });

  it('says when the profile could not be read, and ignores an answer for an earlier profile', async () => {
    const demo = demoAdminApi(new Date());
    let release: () => void = () => undefined;
    openAdmin('/admin/outlets/new', {
      api: {
        profile: (did) =>
          did === 'did:plc:demoglobe'
            ? new Promise((resolve, reject) => {
                release = () => reject(new Error('late'));
              })
            : did === 'did:plc:demoglobenews'
              ? Promise.reject(new DirectoryError('not_found'))
              : demo.profile(did),
      },
    });
    await screen.findByLabelText(LABEL);
    await search('Boston Globe');
    click('Profile for @bostonglobe.com');
    expect(screen.getByText('Loading the profile…')).toBeInTheDocument();
    click('‹ Back to results');
    click('Profile for @globesports.bsky.social');
    await settle();
    release();
    await settle();
    expect(screen.getByRole('region', { name: 'Boston Globe Sports' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    click('‹ Back to results');
    click('Profile for @bostonglobenews.bsky.social');
    await settle();
    expect(screen.getByRole('alert')).toHaveTextContent(new DirectoryError('not_found').message);
    click('‹ Back to results');
    expect(rows()).toHaveLength(3);
  });
});

describe('Admin: an exact handle or link still works', () => {
  it('goes straight to the account for an @handle or a bsky.app link', async () => {
    const search = vi.fn(demoAdminApi(new Date()).search);
    openAdmin('/admin/outlets/new', { api: { search } });
    await screen.findByLabelText(LABEL);
    await search_('@houstonchronicle.com');
    expect(screen.getByRole('group', { name: 'Bluesky account' })).toHaveTextContent(
      'Houston Chronicle',
    );
    expect(screen.queryByRole('button', { name: '‹ Back to results' })).toBeNull();
    await search_('https://bsky.app/profile/chicagotribune.com');
    expect(screen.getByRole('group', { name: 'Bluesky account' })).toHaveTextContent(
      'Chicago Tribune',
    );
    // A dotted word is tried as a handle first.
    await search_('houstonchronicle.com');
    expect(screen.getByRole('group', { name: 'Bluesky account' })).toBeInTheDocument();
    expect(search).not.toHaveBeenCalled();
  });

  it('falls back to a name search when a dotted word is no handle', async () => {
    openAdmin('/admin/outlets/new');
    await screen.findByLabelText(LABEL);
    await search_('nobody.example');
    expect(results()).toHaveTextContent('No Bluesky accounts matched “nobody.example”.');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('says when an @handle is not on Bluesky', async () => {
    openAdmin('/admin/outlets/new');
    await screen.findByLabelText(LABEL);
    await search_('@nobody.example');
    expect(screen.getByRole('alert')).toHaveTextContent(new DirectoryError('not_found').message);
    expect(where()).toBe('/admin/outlets/new');
  });
});

async function search_(text: string) {
  type(LABEL, text);
  click('Search');
  await settle();
}

/** A promise the test settles by hand. */
function later<T>() {
  let settle: { resolve: (v: T) => void; reject: (e: unknown) => void } = {
    resolve: () => undefined,
    reject: () => undefined,
  };
  const promise = new Promise<T>((resolve, reject) => {
    settle = { resolve, reject };
  });
  return { promise, ...settle };
}

describe('Admin: answers that arrive late or fail', () => {
  it('says when a chosen account cannot be looked up, or a dotted word fails another way', async () => {
    const demo = demoAdminApi(new Date());
    openAdmin('/admin/outlets/new', {
      api: {
        lookUp: async (h) => {
          if (h === 'bostonglobenews.bsky.social') throw new DirectoryError('no_name_back');
          if (h === 'down.example') throw new DirectoryError('unreachable');
          return demo.lookUp(h);
        },
      },
    });
    await screen.findByLabelText(LABEL);
    await search('Boston Globe');
    click('Choose @bostonglobenews.bsky.social');
    await settle();
    expect(screen.getByRole('alert')).toHaveTextContent(new DirectoryError('no_name_back').message);
    await search('down.example');
    expect(screen.getByRole('alert')).toHaveTextContent(new DirectoryError('unreachable').message);
    expect(screen.queryByRole('region', { name: /Bluesky accounts/ })).toBeNull();
  });

  it('drops a lookup or search that a newer search replaced', async () => {
    const demo = demoAdminApi(new Date());
    const slowLookUp = later<Awaited<ReturnType<typeof demo.lookUp>>>();
    const failLookUp = later<Awaited<ReturnType<typeof demo.lookUp>>>();
    const slowSearch = later<SearchPage>();
    openAdmin('/admin/outlets/new', {
      api: {
        lookUp: (h) =>
          h === 'bostonglobe.com'
            ? slowLookUp.promise
            : h === 'globesports.bsky.social'
              ? failLookUp.promise
              : demo.lookUp(h),
        search: (q) => (q === 'slow' ? slowSearch.promise : demo.search(q)),
      },
    });
    await screen.findByLabelText(LABEL);
    await search('Boston Globe');
    click('Choose @bostonglobe.com');
    click('Choose @globesports.bsky.social');
    const submit = (text: string) => {
      type(LABEL, text);
      fireEvent.submit(screen.getByLabelText(LABEL).closest('form')!);
    };
    submit('slow');
    submit('athletic');
    await settle();
    slowLookUp.resolve(await demo.lookUp('bostonglobe.com'));
    failLookUp.reject(new DirectoryError('unreachable'));
    slowSearch.reject(new Error('late'));
    await settle();
    expect(screen.queryByRole('group', { name: 'Bluesky account' })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toHaveTextContent('The Athletic');
  });

  it('drops a next page or a profile that arrives after the view moved on', async () => {
    const demo = demoAdminApi(new Date());
    const nextPage = later<SearchPage>();
    const slowProfile = later<Awaited<ReturnType<typeof demo.profile>>>();
    openAdmin('/admin/outlets/new', {
      api: {
        search: (q, cursor) => (cursor ? nextPage.promise : demo.search(q)),
        profile: (did) => (did === 'did:plc:demoglobe' ? slowProfile.promise : demo.profile(did)),
      },
    });
    await screen.findByLabelText(LABEL);
    await search('local news');
    click('Show more');
    await search('Boston Globe');
    nextPage.resolve(await demo.search('local news', '25'));
    await settle();
    expect(rows()).toHaveLength(3);
    click('Profile for @bostonglobe.com');
    click('‹ Back to results');
    click('Profile for @globesports.bsky.social');
    await settle();
    slowProfile.resolve(await demo.profile('did:plc:demoglobe'));
    await settle();
    expect(screen.getByRole('region', { name: 'Boston Globe Sports' })).toBeInTheDocument();
  });

  it('shows what it can of odd verification and posts', async () => {
    const demo = demoAdminApi(new Date());
    const odd = {
      status: 'valid' as const,
      trusted: false,
      by: [{ name: 'A newsroom', handle: null, valid: false, at: null }],
    };
    openAdmin('/admin/outlets/new', {
      api: {
        search: async (q) => {
          const page = await demo.search(q);
          return { ...page, accounts: page.accounts.map((a) => ({ ...a, verification: odd })) };
        },
        profile: async (did) => ({
          ...(await demo.profile(did)),
          verification: odd,
          recent: [{ text: '', at: '', repost: false, likes: 0, reposts: 0, card: null }],
        }),
      },
    });
    await screen.findByLabelText(LABEL);
    await search('athletic');
    expect(rows()[0]).toHaveTextContent('Verified by Bluesky');
    click('Profile for @theathletic.com');
    await settle();
    const verification = screen.getByRole('region', { name: 'Verification' });
    expect(verification).toHaveTextContent('A newsroom · Bluesky marks it no longer valid');
    const posts = screen.getByRole('region', { name: 'Recent posts' });
    expect(within(posts).getByRole('listitem')).toHaveTextContent(/^0 likes · 0 reposts$/);
  });
});
