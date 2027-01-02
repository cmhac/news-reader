import type { FeedEntry } from '@news-reader/contracts';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EditQueue } from './EditQueue';
import { QueueStore, useQueueData } from './queueStore';

const entry = (id: string, i: number) =>
  ({
    id,
    source_name: 'Outlet',
    queue_place: i + 1,
    queued_at: '2027-01-01T00:00:00Z',
    item: { title: id },
  }) as unknown as FeedEntry;

const setup = async (ids: string[], page?: string[]) => {
  let saved = ids.map(entry);
  const reorder = vi.fn(async () => undefined);
  const store = new QueueStore({
    list: async () => saved,
    add: async () => undefined,
    remove: async () => undefined,
    reorder,
  });
  await store.refresh();
  const follow: { current: string | null } = { current: null };
  const Host = ({ shown }: { shown?: string[] }) => {
    const scroller = useRef<HTMLDivElement>(null);
    const { entries } = useQueueData(store);
    return (
      <div ref={scroller} className="scroller">
        <EditQueue
          store={store}
          entries={entries}
          page={shown}
          follow={follow}
          scroller={scroller}
        />
      </div>
    );
  };
  const view = render(<Host shown={page} />);
  return {
    store,
    reorder,
    follow,
    turnTo: (shown: string[]) => view.rerender(<Host shown={shown} />),
    lose: async (id: string) => {
      saved = saved.filter((e) => e.id !== id);
      await act(() => store.refresh());
    },
  };
};
const titles = () =>
  [...document.querySelectorAll('.nr-queueedit__title')].map((t) => t.textContent);
const button = (name: string) => screen.getByRole('button', { name });

afterEach(() => vi.restoreAllMocks());

describe('EditQueue (spec 149 US4)', () => {
  it('moves an item with the arrow keys, says its new place and keeps the focus', async () => {
    const { reorder } = await setup(['One', 'Two', 'Three']);
    const handle = () => button('Move Three up or down');
    handle().focus();
    fireEvent.keyDown(handle(), { key: 'ArrowUp' });
    expect(titles()).toEqual(['One', 'Three', 'Two']);
    expect(screen.getByRole('status')).toHaveTextContent('Three, 2 of 3');
    expect(handle()).toHaveFocus();
    fireEvent.keyDown(handle(), { key: 'ArrowUp' });
    fireEvent.keyDown(handle(), { key: 'ArrowUp' });
    expect(titles()).toEqual(['Three', 'One', 'Two']);
    fireEvent.keyDown(handle(), { key: 'Enter' });
    fireEvent.keyDown(button('Move Two up or down'), { key: 'ArrowDown' });
    await act(async () => undefined);
    expect(reorder).toHaveBeenCalledTimes(2);
    expect(reorder).toHaveBeenLastCalledWith(['Three', 'One', 'Two']);
  });

  it('moves an item by dragging its handle, scrolling at the edges of the list', async () => {
    const { reorder, lose } = await setup(['One', 'Two', 'Three']);
    const scroller = document.querySelector('.scroller') as HTMLElement;
    scroller.scrollTop = 100;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      const rows = [...document.querySelectorAll('.nr-queueedit__row')];
      if (this === scroller) return { top: 0, bottom: 300 } as DOMRect;
      return { top: 70 + rows.indexOf(this) * 50, height: 50 } as DOMRect;
    });
    const drag = (type: string, y: number) =>
      act(() => {
        button('Move One up or down').dispatchEvent(
          new MouseEvent(type, { bubbles: true, clientY: y }),
        );
      });
    drag('pointerdown', 95);
    drag('pointermove', 180);
    expect(titles()).toEqual(['Two', 'One', 'Three']);
    expect(document.querySelector('.nr-queueedit__row--moving')).toHaveTextContent('One');
    expect(scroller.scrollTop).toBe(100);
    drag('pointermove', 290);
    expect(scroller.scrollTop).toBe(112);
    drag('pointermove', 10);
    expect(scroller.scrollTop).toBe(100);
    drag('pointermove', 180);
    expect(reorder).not.toHaveBeenCalled();
    // One that went on another device in the meantime.
    await lose('Three');
    expect(titles()).toEqual(['Two', 'One']);
    drag('pointerup', 180);
    await act(async () => undefined);
    expect(reorder).toHaveBeenCalledWith(['Two', 'One', 'Three']);
  });

  it('removes an item and moves the focus to the next one', async () => {
    const { store } = await setup(['One', 'Two', 'Three']);
    fireEvent.click(button('Remove Two'));
    expect(titles()).toEqual(['One', 'Three']);
    expect(store.snapshot().notice?.text).toBe('Removed from queue');
    expect(button('Remove Three')).toHaveFocus();
    fireEvent.click(button('Remove Three'));
    expect(button('Remove One')).toHaveFocus();
    // Nothing to move.
    expect(screen.queryByRole('button', { name: /^Move/ })).toBeNull();
    fireEvent.click(button('Remove One'));
    expect(titles()).toEqual([]);
  });

  it('has move up and move down buttons in E-reader, across pages', async () => {
    const { follow, turnTo } = await setup(['One', 'Two', 'Three'], ['One', 'Two']);
    expect(titles()).toEqual(['One', 'Two']);
    expect(screen.queryByRole('button', { name: /up or down/ })).toBeNull();
    expect(button('Move One up')).toBeDisabled();
    fireEvent.click(button('Move Two up'));
    expect(titles()).toEqual(['Two', 'One']);
    expect(follow.current).toBe('Two');
    // It can't go further up, so the other button has the focus.
    expect(button('Move Two down')).toHaveFocus();
    fireEvent.click(button('Move One down'));
    expect(follow.current).toBe('One');
    turnTo(['Two', 'Three']);
    turnTo(['Three', 'One']);
    expect(button('Move One down')).toBeDisabled();
    expect(button('Move One up')).toHaveFocus();
  });
});
