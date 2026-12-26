import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NOW } from '../../tests/app';
import { demoFeedApi, demoTopicsApi } from '../data/demoApi';
import type { TopicsApi } from '../data/topicsApi';
import { EditTopicsSheet, FOLLOW_FULL, recentItems } from './EditTopicsSheet';
import { SHORT_TOPICS } from './shortTopics';
import { useTopicBar } from './useTopicBar';

const onOpen = vi.fn();
const onClose = vi.fn();

function Sheet({ api }: { api: TopicsApi }) {
  const bar = useTopicBar(api, 'me', null, 0);
  return bar && bar.counts.size > 0 ? (
    <EditTopicsSheet bar={bar} onOpen={onOpen} onClose={onClose} notSaved="Not saved" />
  ) : null;
}
const open = async (following: string[] = [], over: Partial<TopicsApi> = {}) => {
  const api = { ...demoTopicsApi(demoFeedApi(NOW), following), ...over };
  const view = render(<Sheet api={api} />);
  await screen.findByRole('dialog', { name: 'Topics' });
  return { api, ...view };
};
const section = (name: string) => screen.getByRole('region', { name });
/** The topic names in a section, top to bottom. */
const listed = (name: string) =>
  within(section(name))
    .getAllByRole('listitem')
    .map((li) => li.querySelector('.nr-topicrow__name')?.firstChild?.textContent);

describe('EditTopicsSheet (spec 121 FR-015)', () => {
  it('lists busy topics, the others in the feed this week, and main topics', async () => {
    await open();
    expect(screen.getByRole('dialog')).toHaveFocus();
    expect(screen.queryByRole('region', { name: 'Following' })).toBeNull();
    expect(listed('Busier than usual')).toEqual(['Local government']);
    expect(section('Busier than usual')).toHaveTextContent(/\d+ items in 2 days/);
    expect(listed('In your feed this week')).toContain('AI');
    expect(section('In your feed this week')).toHaveTextContent('Science and tech');
    expect(listed('In your feed this week')).not.toContain('Local government');
    expect(listed('Main topics')).toContain('Sport');
    fireEvent.click(within(section('Main topics')).getByRole('button', { name: 'Sport' }));
    expect(onOpen).toHaveBeenCalledWith('15000000');
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'a' });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('leaves a section out when it has no topics', async () => {
    await open(['local-government']);
    expect(listed('Following')).toEqual(['Local government']);
    expect(screen.queryByRole('region', { name: 'Busier than usual' })).toBeNull();
  });

  it('counts no recent items for a busy topic the counts leave out', async () => {
    await open([], { topicItems: async () => [{ topic: 'ai', items: 3, recent: 1 }] });
    expect(section('Busier than usual')).toHaveTextContent('0 items in 2 days');
  });

  it('counts one item in the singular', () => {
    expect(recentItems(1)).toBe('1 item in 2 days');
  });

  it('follows and unfollows at once, and says when that was not saved', async () => {
    const { api } = await open();
    fireEvent.click(screen.getByRole('button', { name: 'Follow Sport' }));
    expect(listed('Following')).toEqual(['Sport']);
    expect(listed('Main topics')).not.toContain('Sport');
    // The row moved to another section and kept the focus, so Escape still closes the sheet.
    expect(screen.getByRole('button', { name: 'Following Sport' })).toHaveFocus();
    await waitFor(async () => expect(await api.followed()).toEqual(['15000000']));
    api.unfollow = () => Promise.reject(new Error('down'));
    fireEvent.click(screen.getByRole('button', { name: 'Following Sport' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Not saved');
    expect(listed('Following')).toEqual(['Sport']);
    fireEvent.click(screen.getByRole('button', { name: 'Follow AI' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('keeps the focus in the sheet when an unfollowed topic has no row left', async () => {
    await open(['hockey']);
    fireEvent.click(screen.getByRole('button', { name: 'Following Hockey' }));
    expect(screen.queryByText('Hockey')).toBeNull();
    expect(screen.getByRole('dialog')).toHaveFocus();
  });

  it('says to unfollow one first when the reader follows 10', async () => {
    await open(SHORT_TOPICS.slice(-10).map((t) => t.id));
    fireEvent.click(screen.getByRole('button', { name: 'Follow Sport' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(FOLLOW_FULL);
  });

  it('finds topics with no items this week, and says when none match', async () => {
    await open(['hockey']);
    const search = screen.getByRole('searchbox', { name: 'Search topics' });
    fireEvent.change(search, { target: { value: ' ho' } });
    const found = screen.getByRole('list', { name: 'Matching topics' });
    expect(within(found).getByRole('button', { name: 'Following Hockey' })).toBeInTheDocument();
    expect(within(found).getByRole('button', { name: 'Follow Housing' })).toBeInTheDocument();
    fireEvent.change(search, { target: { value: 'sport' } });
    expect(within(found).getByRole('button', { name: 'Follow Sport' })).toBeInTheDocument();
    fireEvent.change(search, { target: { value: 'zz' } });
    expect(screen.getByText('No topic matches “zz”')).toBeInTheDocument();
  });
});

describe('reordering followed topics (spec 121 US2)', () => {
  const own = ['ai', 'courts', 'books'];
  const handle = (name: string) => screen.getByRole('button', { name: `Move ${name} up or down` });

  it('moves with the arrow keys, keeps the focus and says where the topic is', async () => {
    const { api } = await open(own);
    handle('AI').focus();
    fireEvent.keyDown(handle('AI'), { key: 'ArrowDown' });
    expect(listed('Following')).toEqual(['Courts', 'AI', 'Books']);
    expect(handle('AI')).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('AI, 2 of 3');
    fireEvent.keyDown(handle('Courts'), { key: 'ArrowUp' });
    fireEvent.keyDown(handle('Books'), { key: 'ArrowDown' });
    fireEvent.keyDown(handle('Books'), { key: 'Enter' });
    expect(listed('Following')).toEqual(['Courts', 'AI', 'Books']);
    fireEvent.keyDown(handle('Books'), { key: 'ArrowUp' });
    await waitFor(async () => expect(await api.followed()).toEqual(['courts', 'books', 'ai']));
  });

  it('moves with a drag, and saves once it is let go', async () => {
    const orderFollowed = vi.fn(async () => undefined);
    await open(own, { orderFollowed });
    const rows = () => within(section('Following')).getAllByRole('listitem');
    // Rows are 50 px tall, in whatever order they are now.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return { top: rows().indexOf(this as HTMLElement) * 50, height: 50 } as DOMRect;
    });
    // fireEvent has no PointerEvent in jsdom, so the place is set by hand.
    const drag = (type: 'pointerDown' | 'pointerMove' | 'pointerUp', y = 0) =>
      act(() => {
        const event = new MouseEvent(type.toLowerCase(), { bubbles: true, clientY: y });
        handle('AI').dispatchEvent(event);
      });
    drag('pointerMove', 140);
    drag('pointerUp');
    expect(listed('Following')).toEqual(['AI', 'Courts', 'Books']);
    drag('pointerDown', 25);
    drag('pointerMove', 30);
    drag('pointerMove', 140);
    expect(listed('Following')).toEqual(['Courts', 'Books', 'AI']);
    drag('pointerMove', 60);
    expect(listed('Following')).toEqual(['Courts', 'AI', 'Books']);
    expect(orderFollowed).not.toHaveBeenCalled();
    drag('pointerUp');
    await waitFor(() => expect(orderFollowed).toHaveBeenCalledWith(['courts', 'ai', 'books']));
    // Let go where it started, or a drag the system takes over: nothing to save.
    drag('pointerDown', 60);
    drag('pointerUp');
    drag('pointerDown', 60);
    drag('pointerMove', 140);
    act(() => {
      handle('AI').dispatchEvent(new MouseEvent('pointercancel', { bubbles: true }));
    });
    expect(listed('Following')).toEqual(['Courts', 'AI', 'Books']);
    expect(orderFollowed).toHaveBeenCalledTimes(1);
    vi.restoreAllMocks();
  });
});
