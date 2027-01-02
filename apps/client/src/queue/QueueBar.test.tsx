import type { FeedEntry } from '@news-reader/contracts';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BAR_MS } from '../pages/SavedBar';
import { QueueBar, type QueueBarProps } from './QueueBar';
import { QueueStore } from './queueStore';

const entry = (id: string) => ({ id, queue_place: 1, queued_at: '2027-01-01T00:00:00Z' });
const setup = async (props: Partial<QueueBarProps> = {}) => {
  const store = new QueueStore({
    list: async () => [entry('a') as FeedEntry],
    add: async () => undefined,
    remove: async () => undefined,
    reorder: async () => undefined,
  });
  await store.refresh();
  const ui = (over: Partial<QueueBarProps> = {}) => <QueueBar store={store} {...props} {...over} />;
  const view = render(ui());
  return { store, ...view, update: (over: Partial<QueueBarProps>) => view.rerender(ui(over)) };
};
const pass = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms));
const bar = () => screen.queryByRole('status');

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('QueueBar (spec 149)', () => {
  it('shows what happened for 6 seconds, with Undo', async () => {
    const { store } = await setup();
    expect(bar()).toBeNull();
    act(() => store.remove('a'));
    expect(bar()).toHaveTextContent('Removed from queue');
    await pass(BAR_MS - 300);
    expect(bar()).not.toBeNull();
    await pass(300);
    expect(bar()).toBeNull();
    act(() => store.add(entry('b') as FeedEntry));
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(bar()).toBeNull();
    expect(store.has('b')).toBe(false);
  });

  it('shows an error without Undo', async () => {
    const { store } = await setup();
    vi.spyOn(store['api'], 'remove').mockRejectedValue(new Error('no'));
    await act(async () => store.remove('a'));
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t save. Try again.');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('waits with what was read until the reader is back in the list', async () => {
    const { store, update } = await setup({ covered: true });
    act(() => store.read('a'));
    expect(bar()).toBeNull();
    await pass(BAR_MS * 2);
    update({ covered: false });
    expect(bar()).toHaveTextContent('Read and removed from queue');
    await pass(BAR_MS);
    expect(bar()).toBeNull();
  });

  it('counts only the time the reader can see it', async () => {
    const { store } = await setup();
    act(() => store.read('a'));
    // The article opened in another window.
    vi.mocked(document.hasFocus).mockReturnValue(false);
    await pass(BAR_MS * 2);
    expect(bar()).not.toBeNull();
    // Another tab.
    vi.mocked(document.hasFocus).mockReturnValue(true);
    const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    await pass(BAR_MS * 2);
    expect(bar()).not.toBeNull();
    hidden.mockReturnValue('visible');
    await pass(BAR_MS);
    expect(bar()).toBeNull();
  });

  it('takes the place of another bar, and gives it up to a newer one', async () => {
    const clear = vi.fn();
    const idle = vi.fn();
    const others = (on: boolean) => [
      { on, clear },
      { on: false, clear: idle },
    ];
    const { store, update } = await setup({ others: others(true) });
    act(() => store.remove('a'));
    expect(clear).toHaveBeenCalledTimes(1);
    expect(idle).not.toHaveBeenCalled();
    update({ others: others(false) });
    expect(bar()).not.toBeNull();
    update({ others: others(true) });
    expect(bar()).toBeNull();
  });

  it('keeps what was read while another bar shows over the newsletter', async () => {
    const clear = vi.fn();
    const { store, update } = await setup({ covered: true });
    act(() => store.read('a'));
    update({ others: [{ on: true, clear }] });
    expect(clear).not.toHaveBeenCalled();
    update({ covered: false, others: [{ on: true, clear }] });
    expect(clear).toHaveBeenCalledTimes(1);
    expect(bar()).toHaveTextContent('Read and removed from queue');
  });

  it('is gone on the next screen', async () => {
    const { store, unmount } = await setup();
    act(() => store.remove('a'));
    unmount();
    expect(store.snapshot().notice).toBeNull();
  });
});
