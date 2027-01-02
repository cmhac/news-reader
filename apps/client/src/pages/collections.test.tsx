import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NOW, display, renderAt, where } from '../../tests/app';
import { demoCollectionsApi, type CollectionsApi } from '../data/collectionsApi';
import { demoFeedApi } from '../data/demoApi';
import { demoQueueApi } from '../data/queueApi';
import { FeedError, type FeedApi } from '../data/feedApi';
import { setWide } from '../test-setup';
import { CollectionCover, coverImage } from './CollectionCover';
import { deleteText } from './CollectionMenu';
import { CollectionName, NAME_FAILED, NAME_HINT } from './CollectionName';
import { CollectionPicker, PICKER_FAILED, PICKER_FIRST, itemCount } from './CollectionPicker';
import { FeedScreen } from './Feed';
import { addLabel } from './PickSaved';
import { SavedScreen, collectionMeta } from './Saved';
import { BAR_MS, SavedBar } from './SavedBar';
import { homeMeta } from './SavedHome';
import { unsavedText } from './useFiling';

const routes = (
  <>
    <Route path="/saved/*" element={<SavedScreen />} />
    <Route path="/feed/*" element={<FeedScreen />} />
  </>
);
const start = (
  path: string,
  feed: FeedApi = demoFeedApi(NOW),
  collections?: CollectionsApi,
  theme: 'system' | 'eink' = 'system',
) =>
  renderAt({
    path,
    routes,
    feed,
    collections: collections ?? demoCollectionsApi(feed, () => NOW),
    display: display({ theme }),
  });
const menuFor = async (name: RegExp) => {
  fireEvent.contextMenu((await screen.findAllByRole('button', { name }))[0]!);
  return screen.findByRole('dialog', { name: /Actions for/ });
};
const failing = () => new FeedError('Failed to fetch', true);

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  setWide(false);
});

describe('words (spec 110 contracts/ui.md)', () => {
  it('counts items, collections and what unsaving left', () => {
    expect(itemCount(1)).toBe('1 item');
    expect(itemCount(3)).toBe('3 items');
    expect(homeMeta(1, 1)).toBe('1 item · 1 collection');
    expect(homeMeta(5, 3)).toBe('5 items · 3 collections');
    expect(collectionMeta(0)).toBe('No items yet');
    expect(collectionMeta(2)).toBe('2 items · newest additions first');
    expect(unsavedText(0)).toBe('Removed from All');
    expect(unsavedText(1)).toBe('Removed from All and 1 collection');
    expect(unsavedText(2)).toBe('Removed from All and 2 collections');
    expect(deleteText(0)).toBe('This collection is empty');
    expect(deleteText(1)).toBe('Its 1 item stays in All');
    expect(deleteText(3)).toBe('Its 3 items stay in All');
    expect(addLabel(1)).toBe('Add 1 item');
    expect(addLabel(2)).toBe('Add 2 items');
  });
});

describe('collection covers', () => {
  it('use a news image, a newsletter picture, or the logo', async () => {
    const feed = demoFeedApi(NOW);
    const news = (await feed.entry('demo-news-1'))!;
    const letter = (await feed.entry('demo-letter-4'))!;
    const plain = (await feed.entry('demo-letter-3'))!;
    expect(coverImage({ ...news, item: { ...news.item, image_url: 'https://x.test/a.jpg' } })).toBe(
      'https://x.test/a.jpg',
    );
    expect(coverImage({ ...news, item: { ...news.item, image_url: null } })).toBeNull();
    expect(coverImage(letter)).toBe(letter.featured_images?.[0]?.url);
    expect(coverImage({ ...plain, featured_images: null })).toBeNull();
    const { container } = render(
      <>
        <CollectionCover entries={[{ ...plain, featured_images: null }]} />
        <CollectionCover entries={[{ ...news, item: { ...news.item, image_url: null } }]} />
        <CollectionCover entries={[letter]} variant="grid" />
        <CollectionCover entries={[]} variant="thumb" />
        <CollectionCover entries={[]} variant="new" />
      </>,
    );
    expect(container.querySelectorAll('.nr-cover')).toHaveLength(5);
    expect(container.querySelectorAll('.nr-cover--grid > span')).toHaveLength(4);
    expect(container.querySelectorAll('.nr-logo')).toHaveLength(2);
    expect(container.querySelector('.nr-cover--new .nr-icon')).not.toBeNull();
  });
});

describe('Saved list of collections (spec 110 US3)', () => {
  it('lists Queue first, then All, named collections and New collection', async () => {
    start('/saved');
    const nav = await screen.findByRole('navigation', { name: 'Collections' });
    const rows = within(nav).getAllByRole('button');
    const text = (r: HTMLElement) =>
      [...r.querySelectorAll('.nr-collection-row__text > span')].map((t) => t.textContent);
    expect(rows.map(text)).toEqual([
      ['Queue', 'Nothing queued'],
      ['All', '3 items'],
      ['Long reads', '2 items'],
      ['Weekend', '1 item'],
      ['New collection'],
    ]);
    expect(screen.getByText('3 items · 4 collections')).toBeInTheDocument();
    fireEvent.click(rows[2]!);
    expect(where()).toBe('/saved/c/demo-collection-1');
  });

  it('opens All', async () => {
    start('/saved');
    fireEvent.click(await screen.findByRole('button', { name: /^All/ }));
    expect(where()).toBe('/saved/all');
    expect(await screen.findByRole('heading', { level: 1, name: 'All' })).toBeInTheDocument();
  });

  it('shows how to save, and New collection, when nothing is saved', async () => {
    const feed = demoFeedApi(NOW);
    for (const id of ['demo-letter-4', 'demo-letter-7', 'demo-letter-3'])
      await feed.setSaved(id, false);
    start(
      '/saved',
      feed,
      demoCollectionsApi(feed, () => NOW, []),
    );
    expect(await screen.findByText('Nothing saved yet')).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Collections' });
    expect(
      within(nav)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['QueueNothing queued', 'New collection']);
  });

  it('shows how many are queued, and opens the queue (spec 149)', async () => {
    const feed = demoFeedApi(NOW);
    const queue = demoQueueApi(feed, () => NOW, ['demo-news-2']);
    renderAt({ path: '/saved', routes, feed, queue });
    const row = await screen.findByRole('button', { name: /^Queue/ });
    expect(row).toHaveTextContent('Queue1 item');
    expect(row.querySelector('.nr-cover--queue')).not.toHaveAttribute('data-empty');
    fireEvent.click(row);
    expect(where()).toBe('/saved/queue');
  });

  it('lists everything else when the queue cannot be loaded (spec 149)', async () => {
    const feed = demoFeedApi(NOW);
    const queue = demoQueueApi(feed, () => NOW);
    vi.spyOn(queue, 'list').mockRejectedValue(failing());
    renderAt({ path: '/saved', routes, feed, queue });
    const row = await screen.findByRole('button', { name: /^Queue/ });
    expect(row).toHaveTextContent(/^Queue$/);
    expect(screen.getByRole('button', { name: /^All/ })).toBeInTheDocument();
  });

  it('offers a retry when it fails to load, and says when offline', async () => {
    const feed = demoFeedApi(NOW);
    const collections = demoCollectionsApi(feed, () => NOW);
    const list = vi.spyOn(collections, 'list').mockRejectedValueOnce(failing());
    start('/saved', feed, collections);
    fireEvent.click(await screen.findByRole('button', { name: /Try again/ }));
    expect(await screen.findByRole('navigation', { name: 'Collections' })).toBeInTheDocument();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('makes a new collection and opens it', async () => {
    start('/saved');
    fireEvent.click(await screen.findByRole('button', { name: /New collection/ }));
    const sheet = screen.getByRole('dialog', { name: 'New collection' });
    fireEvent.change(within(sheet).getByRole('textbox', { name: 'Name' }), {
      target: { value: ' Recipes ' },
    });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(where()).toBe('/saved/c/demo-collection-new-1'));
    expect(await screen.findByText('Nothing in Recipes yet')).toBeInTheDocument();
    expect(screen.getByText('No items yet')).toBeInTheDocument();
  });

  it('cancels making a collection', async () => {
    start('/saved');
    fireEvent.click(await screen.findByRole('button', { name: /New collection/ }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Cancel' })[1]!);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows Nothing selected beside the list on a wide screen', async () => {
    setWide(true);
    start('/saved');
    expect(await screen.findByText('Nothing selected')).toBeInTheDocument();
  });

  it('sends old saved-letter links to the letter in All', async () => {
    start('/saved/letter/demo-letter-4');
    await waitFor(() => expect(where()).toBe('/saved/all/letter/demo-letter-4'));
  });
});

describe('the name sheet', () => {
  const others = [{ id: 'c1', name: 'Recipes' }];

  it('checks names before saving: empty, taken and All', async () => {
    const onSave = vi.fn(async () => undefined);
    render(<CollectionName others={others} onSave={onSave} onCancel={vi.fn()} />);
    const input = screen.getByRole('textbox', { name: 'Name' });
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('maxlength', '40');
    expect(screen.getByText(NAME_HINT)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create' })).toBeDisabled();
    fireEvent.change(input, { target: { value: 'recipes' } });
    fireEvent.submit(input.closest('form')!);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'You already have a collection called recipes',
    );
    expect(input).toHaveAttribute('aria-invalid', 'true');
    fireEvent.change(input, { target: { value: 'all' } });
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.submit(input.closest('form')!);
    expect(screen.getByRole('alert')).toHaveTextContent('called all');
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.submit(input.closest('form')!);
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a name');
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Escape' });
  });

  it('says when the server finds the name taken, or saving failed', async () => {
    const { CollectionNameTaken } = await import('../data/collectionsApi');
    const onSave = vi
      .fn()
      .mockRejectedValueOnce(new CollectionNameTaken('Trips'))
      .mockRejectedValueOnce(failing());
    render(<CollectionName others={[]} onSave={onSave} onCancel={vi.fn()} />);
    const input = screen.getByRole('textbox', { name: 'Name' });
    fireEvent.change(input, { target: { value: 'Trips' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You already have a collection called Trips',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(NAME_FAILED);
  });

  it('renames: keeps the same name without saving, and closes on Escape', () => {
    const onSave = vi.fn(async () => undefined);
    const onCancel = vi.fn();
    render(
      <CollectionName current={others[0]} others={others} onSave={onSave} onCancel={onCancel} />,
    );
    expect(screen.getByRole('dialog', { name: 'Rename collection' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save name' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(2);
  });
});

describe('Add to collection (spec 110 US2)', () => {
  const picker = async (over: Partial<Parameters<typeof CollectionPicker>[0]> = {}) => {
    const feed = demoFeedApi(NOW);
    const api = over.api ?? demoCollectionsApi(feed, () => NOW);
    const props = {
      itemId: 'demo-letter-4',
      api,
      saved: true,
      onClose: vi.fn(),
      onAdded: vi.fn(),
      onRemoved: vi.fn(),
      onSaved: vi.fn(),
      ...over,
    };
    render(<CollectionPicker {...props} />);
    await screen.findByRole('checkbox', { name: /Long reads/ });
    return { ...props, feed };
  };

  it('ticks the collections the item is in, and changes them at once', async () => {
    const { api, onAdded, onRemoved } = await picker();
    const long = screen.getByRole('checkbox', { name: /Long reads/ });
    const weekend = screen.getByRole('checkbox', { name: /Weekend/ });
    expect(long).toBeChecked();
    expect(weekend).not.toBeChecked();
    fireEvent.click(weekend);
    expect(weekend).toBeChecked();
    await waitFor(() =>
      expect(onAdded).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'demo-collection-2', name: 'Weekend' }),
      ),
    );
    expect(await api.memberships('demo-letter-4')).toContain('demo-collection-2');
    fireEvent.click(long);
    await waitFor(() => expect(onRemoved).toHaveBeenCalledWith('demo-collection-1'));
    expect(await api.memberships('demo-letter-4')).toEqual(['demo-collection-2']);
    expect(screen.getByText(/Weekend/).parentElement).toHaveTextContent('2 items');
  });

  it('puts a tick back and says so when the change fails', async () => {
    const feed = demoFeedApi(NOW);
    const api = demoCollectionsApi(feed, () => NOW);
    vi.spyOn(api, 'add').mockRejectedValue(failing());
    await picker({ api });
    const weekend = screen.getByRole('checkbox', { name: /Weekend/ });
    fireEvent.click(weekend);
    expect(await screen.findByRole('alert')).toHaveTextContent(PICKER_FAILED);
    expect(weekend).not.toBeChecked();
  });

  it('saves an unsaved item when it is filed, once', async () => {
    const { onSaved, feed } = await picker({ itemId: 'demo-news-1', saved: false });
    void feed;
    fireEvent.click(screen.getByRole('checkbox', { name: /Weekend/ }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith('demo-news-1'));
    fireEvent.click(screen.getByRole('checkbox', { name: /Long reads/ }));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /Long reads/ })).toBeChecked());
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('makes a new collection from the picker and files the item in it', async () => {
    const { api } = await picker();
    fireEvent.click(screen.getByRole('button', { name: 'New collection' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Trips' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    const trips = await screen.findByRole('checkbox', { name: /Trips/ });
    await waitFor(() => expect(trips).toBeChecked());
    expect((await api.list())[0]!.name).toBe('Trips');
    fireEvent.click(screen.getByRole('button', { name: 'New collection' }));
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'New collection' })).getByRole('button', {
        name: 'Cancel',
      }),
    );
    expect(screen.getByRole('dialog', { name: 'Add to collection' })).toBeInTheDocument();
  });

  it('invites a first collection, says when it cannot load, and closes', async () => {
    const feed = demoFeedApi(NOW);
    const empty = demoCollectionsApi(feed, () => NOW, []);
    const onClose = vi.fn();
    const { unmount } = render(
      <CollectionPicker itemId="demo-letter-4" api={empty} saved onClose={onClose} />,
    );
    expect(await screen.findByText(PICKER_FIRST)).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(3);
    unmount();
    const broken = demoCollectionsApi(feed, () => NOW);
    vi.spyOn(broken, 'list').mockRejectedValue(failing());
    render(<CollectionPicker itemId="demo-letter-4" api={broken} saved onClose={onClose} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(PICKER_FAILED);
    expect(screen.queryByText(PICKER_FIRST)).toBeNull();
  });

  it('ignores answers that arrive after it closed', async () => {
    const feed = demoFeedApi(NOW);
    const api = demoCollectionsApi(feed, () => NOW);
    let fail: (e: unknown) => void = () => {};
    vi.spyOn(api, 'list').mockReturnValueOnce(new Promise((_, r) => (fail = r)));
    const { unmount } = render(
      <CollectionPicker itemId="demo-letter-4" api={api} saved onClose={vi.fn()} />,
    );
    unmount();
    await act(async () => fail(failing()));
    let pass: (v: never[]) => void = () => {};
    vi.spyOn(api, 'list').mockReturnValueOnce(new Promise((r) => (pass = r)));
    const second = render(
      <CollectionPicker itemId="demo-letter-4" api={api} saved onClose={vi.fn()} />,
    );
    second.unmount();
    await act(async () => pass([]));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('the Saved bar', () => {
  it('offers its action and goes away by itself', () => {
    vi.useFakeTimers();
    const onAction = vi.fn();
    const onTimeout = vi.fn();
    render(
      <SavedBar
        text="Saved"
        action="Add to collection"
        onAction={onAction}
        onTimeout={onTimeout}
        onDismiss={vi.fn()}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Saved');
    fireEvent.click(screen.getByRole('button', { name: 'Add to collection' }));
    expect(onAction).toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(BAR_MS));
    expect(onTimeout).toHaveBeenCalled();
  });
});

describe('filing from the feed (spec 110 FR-004, FR-005)', () => {
  it('saving shows the Saved bar; Add to collection files it; Open goes to the collection', async () => {
    const feed = demoFeedApi(NOW);
    start('/feed', feed);
    fireEvent.click(
      within(await menuFor(/Sample newsletter issue 2/)).getByRole('button', { name: 'Save' }),
    );
    const bar = (await screen.findByText('Saved', { selector: '.nr-undo span' })).closest(
      '.nr-undo',
    ) as HTMLElement;
    expect(within(bar).getByRole('button', { name: 'Add to collection' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add to collection' }));
    fireEvent.click(await screen.findByRole('checkbox', { name: /Weekend/ }));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /Weekend/ })).toBeChecked());
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(await screen.findByText('Added to Weekend')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(where()).toBe('/saved/c/demo-collection-2');
  });

  it('closes the Saved bar, and the item stays saved (spec 131)', async () => {
    const feed = demoFeedApi(NOW);
    start('/feed', feed);
    fireEvent.click(
      within(await menuFor(/Sample newsletter issue 2/)).getByRole('button', { name: 'Save' }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Close' }));
    expect(screen.queryByText('Saved', { selector: '.nr-undo span' })).toBeNull();
    const menu = await menuFor(/Sample newsletter issue 2/);
    expect(within(menu).getByRole('button', { name: 'Unsave' })).toBeInTheDocument();
  });

  it('files an unsaved card from its menu, which saves it, and unsaving says what it left', async () => {
    const feed = demoFeedApi(NOW);
    start('/feed', feed);
    fireEvent.click(
      within(await menuFor(/Sample newsletter issue 2/)).getByRole('button', {
        name: 'Add to collection…',
      }),
    );
    fireEvent.click(await screen.findByRole('checkbox', { name: /Weekend/ }));
    fireEvent.click(await screen.findByRole('checkbox', { name: /Long reads/ }));
    await waitFor(async () => expect(await feed.savedEntry('demo-letter-2')).not.toBeNull());
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /Long reads/ })).toBeChecked());
    fireEvent.click(screen.getByRole('checkbox', { name: /Long reads/ }));
    await waitFor(() =>
      expect(screen.getByRole('checkbox', { name: /Long reads/ })).not.toBeChecked(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    // Into one collection: the bar offers to open it.
    expect(await screen.findByText('Added to Weekend')).toBeInTheDocument();
    const menu = await menuFor(/Sample newsletter issue 2/);
    await act(async () => undefined);
    fireEvent.click(within(menu).getByRole('button', { name: 'Unsave' }));
    expect(await screen.findByText('Removed from All and 1 collection')).toBeInTheDocument();
  });

  it('takes the bar and message back when saving fails', async () => {
    const feed = demoFeedApi(NOW);
    vi.spyOn(feed, 'setSaved').mockRejectedValue(failing());
    start('/feed', feed);
    fireEvent.click(
      within(await menuFor(/Sample newsletter issue 2/)).getByRole('button', { name: 'Save' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t save.');
    expect(screen.queryByText('Add to collection')).toBeNull();
  });

  it('the reading view offers Add to collection, and its bookmark shows the Saved bar', async () => {
    setWide(true);
    const feed = demoFeedApi(NOW);
    start('/feed/letter/demo-letter-2', feed);
    await screen.findByTitle(/^Newsletter:/);
    fireEvent.click(await screen.findByRole('button', { name: 'Save', pressed: false }));
    expect(await screen.findByRole('button', { name: 'Add to collection' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save', pressed: true }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Add to collection' })).toBeNull(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Add to collection…' }));
    expect(await screen.findByRole('dialog', { name: 'Add to collection' })).toBeInTheDocument();
  });
});

describe('a named collection (spec 110 US3, US4)', () => {
  it('lists its items, latest added first, with back, meta and its menu', async () => {
    start('/saved/c/demo-collection-1');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Long reads' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('2 items · newest additions first')).toBeInTheDocument();
    const order = [...document.querySelectorAll('[data-row]')].map((r) =>
      r.getAttribute('data-row'),
    );
    expect(order).toEqual(['demo-letter-4', 'demo-letter-3']);
    fireEvent.click(screen.getByRole('button', { name: 'Back to Collections' }));
    expect(where()).toBe('/saved');
  });

  it('opens a letter inside the collection; its back link names the collection', async () => {
    start('/saved/c/demo-collection-1');
    const [first] = await screen.findAllByRole('article');
    fireEvent.click(within(first!).getAllByRole('button')[0]!);
    expect(where()).toBe('/saved/c/demo-collection-1/letter/demo-letter-4');
    fireEvent.click(await screen.findByRole('button', { name: 'Back to long reads' }));
    expect(where()).toBe('/saved/c/demo-collection-1');
  });

  it('removes an item from the collection only', async () => {
    const feed = demoFeedApi(NOW);
    start('/saved/c/demo-collection-1', feed);
    await screen.findAllByRole('article');
    fireEvent.click(
      within(await menuFor(/Sample newsletter issue 4/)).getByRole('button', {
        name: 'Remove from Long reads',
      }),
    );
    expect(await screen.findByText('Removed from Long reads')).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(1));
    expect(await feed.savedEntry('demo-letter-4')).not.toBeNull();
    expect(await screen.findByText('1 item · newest additions first')).toBeInTheDocument();
  });

  it('puts a removed item back when removing fails', async () => {
    const feed = demoFeedApi(NOW);
    const collections = demoCollectionsApi(feed, () => NOW);
    vi.spyOn(collections, 'take').mockRejectedValue(failing());
    start('/saved/c/demo-collection-1', feed, collections);
    await screen.findAllByRole('article');
    fireEvent.click(
      within(await menuFor(/Sample newsletter issue 4/)).getByRole('button', {
        name: 'Remove from Long reads',
      }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(PICKER_FAILED);
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(2));
  });

  it('unsaving inside a collection takes the card away and says how many collections it left', async () => {
    const feed = demoFeedApi(NOW);
    start('/saved/c/demo-collection-1', feed);
    await screen.findAllByRole('article');
    const menu = await menuFor(/Sample newsletter issue 4/);
    await act(async () => undefined);
    fireEvent.click(within(menu).getByRole('button', { name: 'Unsave' }));
    expect(await screen.findByText('Removed from All and 1 collection')).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(1));
  });

  it('unticking this collection in the picker takes the card away', async () => {
    start('/saved/c/demo-collection-1');
    await screen.findAllByRole('article');
    fireEvent.click(
      within(await menuFor(/Sample newsletter issue 4/)).getByRole('button', {
        name: 'Add to collection…',
      }),
    );
    const long = await screen.findByRole('checkbox', { name: /Long reads/ });
    fireEvent.click(long);
    fireEvent.click(screen.getByRole('checkbox', { name: /Weekend/ }));
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(await screen.findByText('Added to Weekend')).toBeInTheDocument();
  });

  it('renames the collection, refusing a taken name', async () => {
    start('/saved/c/demo-collection-1');
    fireEvent.click(await screen.findByRole('button', { name: 'Collection actions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
    const input = screen.getByRole('textbox', { name: 'Name' });
    expect(input).toHaveValue('Long reads');
    fireEvent.change(input, { target: { value: 'weekend' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save name' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'You already have a collection called weekend',
    );
    fireEvent.change(input, { target: { value: 'Longer reads' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save name' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Longer reads' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Collection actions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Rename collection' })).getByRole('button', {
        name: 'Cancel',
      }),
    );
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('deletes the collection after asking; its items stay in All', async () => {
    const feed = demoFeedApi(NOW);
    start('/saved/c/demo-collection-1', feed);
    fireEvent.click(await screen.findByRole('button', { name: 'Collection actions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete collection' }));
    const ask = screen.getByRole('alertdialog', { name: 'Delete Long reads?' });
    expect(within(ask).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    fireEvent.click(within(ask).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Collection actions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete collection' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete collection' }));
    await waitFor(() => expect(where()).toBe('/saved'));
    expect(
      await screen.findByText('Deleted Long reads. Its items are still in All.'),
    ).toBeInTheDocument();
    expect(await feed.savedEntry('demo-letter-4')).not.toBeNull();
  });

  it('says when deleting fails', async () => {
    const feed = demoFeedApi(NOW);
    const collections = demoCollectionsApi(feed, () => NOW);
    vi.spyOn(collections, 'remove').mockRejectedValue(failing());
    start('/saved/c/demo-collection-1', feed, collections);
    fireEvent.click(await screen.findByRole('button', { name: 'Collection actions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete collection' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete collection' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(PICKER_FAILED);
  });

  it('closes its menu with Escape or the backdrop', async () => {
    start('/saved/c/demo-collection-1');
    fireEvent.click(await screen.findByRole('button', { name: 'Collection actions' }));
    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Long reads' }), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Collection actions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close the menu' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('adds saved items from All to an empty collection', async () => {
    const feed = demoFeedApi(NOW);
    const collections = demoCollectionsApi(feed, () => NOW);
    const made = await collections.create('Recipes');
    start(`/saved/c/${made.id}`, feed, collections);
    fireEvent.click(await screen.findByRole('button', { name: 'Add saved items' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Add to Recipes' })).toBeInTheDocument();
    const add = screen.getByRole('button', { name: 'Add 0 items' });
    expect(add).toBeDisabled();
    fireEvent.click(await screen.findByRole('checkbox', { name: /Sample newsletter issue 4/ }));
    // Tapping a card ticks it too.
    const [, second] = screen.getAllByRole('article');
    fireEvent.click(within(second!).getAllByRole('button')[0]!);
    expect(screen.getByText('2 chosen')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: /Sample newsletter issue 7/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Sample newsletter issue 7/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Add 2 items' }));
    expect(await screen.findByText('Added 2 items to Recipes')).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(2));
  });

  it('shows items already in the collection ticked and fixed, and cancels', async () => {
    start('/saved/c/demo-collection-1');
    await screen.findAllByRole('article');
    fireEvent.click(screen.getByRole('button', { name: 'Collection actions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add saved items' }));
    const fixed = await screen.findByRole('checkbox', {
      name: /Sample newsletter issue 4 \(already in Long reads\)/,
    });
    expect(fixed).toBeChecked();
    expect(fixed).toBeDisabled();
    const [first] = screen.getAllByRole('article');
    fireEvent.click(within(first!).getAllByRole('button')[0]!);
    expect(screen.getByText('0 chosen')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Long reads' })).toBeInTheDocument();
  });

  it('says when adding saved items fails', async () => {
    const feed = demoFeedApi(NOW);
    const collections = demoCollectionsApi(feed, () => NOW);
    vi.spyOn(collections, 'addMany').mockRejectedValue(failing());
    start('/saved/c/demo-collection-2', feed, collections);
    await screen.findAllByRole('article');
    fireEvent.click(screen.getByRole('button', { name: 'Collection actions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add saved items' }));
    fireEvent.click(await screen.findByRole('checkbox', { name: /Sample newsletter issue 4/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Add 1 item' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(PICKER_FAILED);
  });

  it('Add saved items loads older items and retries a failed load', async () => {
    const feed = demoFeedApi(NOW);
    const collections = demoCollectionsApi(feed, () => NOW);
    const page = feed.savedPage.bind(feed);
    let calls = 0;
    feed.savedPage = async (after) => {
      calls += 1;
      if (calls === 1) throw failing();
      const full = await page(after);
      return { entries: full.entries.slice(0, 1), hasMore: full.entries.length > 1 };
    };
    const made = await collections.create('Recipes');
    start(`/saved/c/${made.id}`, feed, collections);
    fireEvent.click(await screen.findByRole('button', { name: 'Add saved items' }));
    fireEvent.click(await screen.findByRole('button', { name: /Try again/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Show older items' }));
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(2));
  });

  it('says when nothing is saved to add', async () => {
    const feed = demoFeedApi(NOW);
    for (const id of ['demo-letter-4', 'demo-letter-7', 'demo-letter-3'])
      await feed.setSaved(id, false);
    const collections = demoCollectionsApi(feed, () => NOW, []);
    const made = await collections.create('Recipes');
    start(`/saved/c/${made.id}`, feed, collections);
    fireEvent.click(await screen.findByRole('button', { name: 'Add saved items' }));
    expect(await screen.findByText('Nothing saved yet')).toBeInTheDocument();
  });

  it('goes back to the list when the collection is gone', async () => {
    start('/saved/c/nope');
    await waitFor(() => expect(where()).toBe('/saved'));
  });

  it('ignores a collection lookup that fails or arrives after leaving', async () => {
    const feed = demoFeedApi(NOW);
    const collections = demoCollectionsApi(feed, () => NOW);
    vi.spyOn(collections, 'list').mockRejectedValueOnce(failing());
    start('/saved/c/demo-collection-1', feed, collections);
    await screen.findAllByRole('article');
    expect(screen.queryByRole('button', { name: 'Collection actions' })).toBeNull();
    let pass: (v: never[]) => void = () => {};
    const late = demoCollectionsApi(feed, () => NOW);
    vi.spyOn(late, 'list').mockReturnValueOnce(new Promise((r) => (pass = r)));
    const second = renderAt({
      path: '/saved/c/demo-collection-1',
      routes,
      feed,
      collections: late,
    });
    second.unmount();
    await act(async () => pass([]));
  });

  it('pages a collection in E-reader', async () => {
    start('/saved/c/demo-collection-1', demoFeedApi(NOW), undefined, 'eink');
    expect(
      await screen.findByRole('navigation', { name: 'Collections pages' }),
    ).toBeInTheDocument();
  });
});

describe('less common paths (spec 110)', () => {
  it('shows an outlet logo on a cover when the outlet has no picture', async () => {
    const feed = demoFeedApi(NOW);
    const news = (await feed.entry('demo-news-1'))!;
    const { container } = render(
      <CollectionCover
        entries={[
          {
            ...news,
            source_kind: 'outlet',
            source_avatar_url: null,
            item: { ...news.item, image_url: null },
          },
        ]}
      />,
    );
    expect(container.querySelector('img')).toBeNull();
  });

  it('keeps sheets open on keys other than Escape', async () => {
    const onCancel = vi.fn();
    const { unmount } = render(<CollectionName others={[]} onSave={vi.fn()} onCancel={onCancel} />);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'a' });
    expect(onCancel).not.toHaveBeenCalled();
    unmount();
    const onClose = vi.fn();
    const feed = demoFeedApi(NOW);
    render(
      <CollectionPicker
        itemId="demo-letter-4"
        api={demoCollectionsApi(feed, () => NOW)}
        saved
        onClose={onClose}
      />,
    );
    await screen.findByRole('checkbox', { name: /Long reads/ });
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'a' });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps the collection menu and delete question open on other keys; Escape cancels delete', async () => {
    start('/saved/c/demo-collection-1');
    fireEvent.click(await screen.findByRole('button', { name: 'Collection actions' }));
    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Long reads' }), { key: 'a' });
    expect(screen.getByRole('dialog', { name: 'Long reads' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete collection' }));
    const ask = screen.getByRole('alertdialog', { name: 'Delete Long reads?' });
    fireEvent.keyDown(ask, { key: 'a' });
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    fireEvent.keyDown(ask, { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('lists an empty collection without a picture, and ignores answers after leaving', async () => {
    const feed = demoFeedApi(NOW);
    const collections = demoCollectionsApi(feed, () => NOW);
    await collections.create('Empty one');
    start('/saved', feed, collections);
    expect(await screen.findByText('Empty one')).toBeInTheDocument();
    expect(screen.getByText('0 items')).toBeInTheDocument();

    let pass: (v: never[]) => void = () => {};
    const late = demoCollectionsApi(feed, () => NOW);
    vi.spyOn(late, 'list').mockReturnValueOnce(new Promise((r) => (pass = r)));
    const second = renderAt({ path: '/saved', routes, feed, collections: late });
    second.unmount();
    await act(async () => pass([]));

    let fail: (e: unknown) => void = () => {};
    const broken = demoCollectionsApi(feed, () => NOW);
    vi.spyOn(broken, 'list').mockReturnValueOnce(new Promise((_, r) => (fail = r)));
    const third = renderAt({ path: '/saved', routes, feed, collections: broken });
    third.unmount();
    await act(async () => fail(failing()));
  });

  it('shows no Added bar when the picker closes without filing', async () => {
    start('/feed');
    fireEvent.click(
      within(await menuFor(/Sample newsletter issue 2/)).getByRole('button', {
        name: 'Add to collection…',
      }),
    );
    await screen.findByRole('checkbox', { name: /Weekend/ });
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open' })).toBeNull();
  });

  it('says only "Removed from All" when the collection count could not be read', async () => {
    const feed = demoFeedApi(NOW);
    const collections = demoCollectionsApi(feed, () => NOW);
    vi.spyOn(collections, 'memberships').mockRejectedValue(failing());
    start('/saved/all', feed, collections);
    await screen.findAllByRole('article');
    fireEvent.click(
      within(await menuFor(/Sample newsletter issue 4/)).getByRole('button', { name: 'Unsave' }),
    );
    expect(await screen.findByText('Removed from All')).toBeInTheDocument();
  });

  it('loads older items in a collection', async () => {
    const feed = demoFeedApi(NOW);
    const collections = demoCollectionsApi(feed, () => NOW);
    const page = collections.page.bind(collections);
    collections.page = async (id, after) => {
      const full = await page(id, after);
      return { entries: full.entries.slice(0, 1), hasMore: full.entries.length > 1 };
    };
    start('/saved/c/demo-collection-1', feed, collections);
    expect(await screen.findAllByRole('article')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Show older items' }));
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(2));
  });

  it('filing an item into another collection from inside one keeps its card', async () => {
    start('/saved/c/demo-collection-1');
    await screen.findAllByRole('article');
    fireEvent.click(
      within(await menuFor(/Sample newsletter issue 4/)).getByRole('button', {
        name: 'Add to collection…',
      }),
    );
    const weekend = await screen.findByRole('checkbox', { name: /Weekend/ });
    fireEvent.click(weekend);
    await waitFor(() => expect(weekend).toBeChecked());
    fireEvent.click(weekend);
    await waitFor(() => expect(weekend).not.toBeChecked());
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });

  it('the reading view in All files an unsaved letter, saving it, and saving again shows the bar', async () => {
    setWide(true);
    const feed = demoFeedApi(NOW);
    start('/saved/all/letter/demo-letter-4', feed);
    await screen.findByTitle(/^Newsletter:/);
    fireEvent.click(await screen.findByRole('button', { name: 'Save', pressed: true }));
    await screen.findByRole('button', { name: 'Save', pressed: false });
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Add to collection…' }));
    fireEvent.click(await screen.findByRole('checkbox', { name: /Weekend/ }));
    await waitFor(async () => expect(await feed.savedEntry('demo-letter-4')).not.toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save', pressed: false }));
    expect(await screen.findByRole('button', { name: 'Add to collection' })).toBeInTheDocument();
  });

  it('shows no empty state or name until an empty collection is found', async () => {
    const feed = demoFeedApi(NOW);
    const collections = demoCollectionsApi(feed, () => NOW);
    const made = await collections.create('Empty one');
    vi.spyOn(collections, 'list').mockRejectedValue(failing());
    start(`/saved/c/${made.id}`, feed, collections);
    expect(await screen.findByRole('region', { name: 'Collections' })).toBeInTheDocument();
    // Spec 130: the list could not be read, so words stand where the name would be.
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Collection' }),
    ).toBeInTheDocument();
    await act(async () => undefined);
    expect(screen.queryByText(/Nothing in/)).toBeNull();
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('a letter opened in a collection not yet found goes back to Collections', async () => {
    setWide(true);
    const feed = demoFeedApi(NOW);
    const collections = demoCollectionsApi(feed, () => NOW);
    vi.spyOn(collections, 'list').mockRejectedValue(failing());
    start('/saved/c/demo-collection-1/letter/demo-letter-4', feed, collections);
    await screen.findByTitle(/^Newsletter:/);
    expect(screen.getAllByRole('button', { name: /Back to collections/i }).length).toBeGreaterThan(
      0,
    );
  });

  it('puts a tick back when taking an item out fails', async () => {
    const feed = demoFeedApi(NOW);
    const api = demoCollectionsApi(feed, () => NOW);
    vi.spyOn(api, 'take').mockRejectedValue(failing());
    render(<CollectionPicker itemId="demo-letter-4" api={api} saved onClose={vi.fn()} />);
    const long = await screen.findByRole('checkbox', { name: /Long reads/ });
    expect(long).toBeChecked();
    fireEvent.click(long);
    expect(await screen.findByRole('alert')).toHaveTextContent(PICKER_FAILED);
    expect(long).toBeChecked();
  });
});

describe('collection title while loading (spec 130)', () => {
  const named = async (list: CollectionsApi['list']) => {
    const feed = demoFeedApi(NOW);
    const base = demoCollectionsApi(feed, () => NOW);
    const [first] = await base.list();
    start(`/saved/c/${first!.id}`, feed, { ...base, list });
  };

  it('draws a skeleton, not an empty title, until the name arrives', async () => {
    await named(() => new Promise<never>(() => undefined));
    expect(screen.getByRole('heading', { level: 1, name: 'Loading' })).toBeInTheDocument();
  });

  it('falls back to words when the list cannot be read', async () => {
    await named(() => Promise.reject(failing()));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Collection' }),
    ).toBeInTheDocument();
  });
});
