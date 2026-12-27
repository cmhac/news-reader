import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { TopicNode, BarPick, TopicsApi } from '../data/topicsApi';
import { TopicBar } from './TopicBar';
import { useTopicBar } from './useTopicBar';

const TREE: TopicNode[] = [
  { code: '11000000', parent: null, level: 1, name: 'Politics' },
  { code: 'G', parent: '11000000', level: 2, name: 'Government' },
  { code: '15000000', parent: null, level: 1, name: 'Sport' },
];
const PICKS: BarPick[] = [
  { topic: 'congress', kind: 'busy' },
  { topic: 'schools', kind: 'common' },
  { topic: '11000000', kind: 'main' },
  { topic: '15000000', kind: 'main' },
];
function api(over: Partial<TopicsApi> = {}): TopicsApi {
  return {
    tree: vi.fn(async () => TREE),
    openBar: vi.fn(async () => PICKS),
    followed: vi.fn(async () => ['ai']),
    topicItems: vi.fn(async () => [{ topic: '11000000', items: 5, recent: 2 }]),
    ...over,
  } as unknown as TopicsApi;
}

const hook = (a: TopicsApi, selected: string | null, version = 0) =>
  renderHook(({ s, v }) => useTopicBar(a, 'me', s, v), {
    initialProps: { s: selected, v: version },
  });

describe('useTopicBar (specs 113, 121, 137)', () => {
  it('has the names, what is followed and what is busy once all of it has loaded', async () => {
    const { result } = hook(api(), null);
    expect(result.current).toBeNull();
    await waitFor(() => expect(result.current).not.toBeNull());
    const bar = result.current!;
    expect(bar).toMatchObject({
      failed: false,
      followed: ['ai'],
      selectedCount: null,
      busy: ['congress'],
    });
    expect([bar.name('ai'), bar.name('11000000'), bar.name('G')]).toEqual([
      'AI',
      'Politics',
      'Government',
    ]);
    expect(['ai', '11000000', 'G', 'nope'].map(bar.followable)).toEqual([true, true, false, false]);
  });

  it('counts again when items arrive, without asking for the topics again', async () => {
    const a = api();
    const { result, rerender } = hook(a, '11000000');
    await waitFor(() => expect(result.current?.selectedCount).toBe(5));
    rerender({ s: '11000000', v: 1 });
    await waitFor(() => expect(a.topicItems).toHaveBeenCalledTimes(2));
    expect(a.openBar).toHaveBeenCalledTimes(1);
    rerender({ s: 'books', v: 1 });
    expect(result.current!.selectedCount).toBeNull();
  });

  it('stays the same on another screen and back', async () => {
    const a = api();
    const first = hook(a, null);
    await waitFor(() => expect(first.result.current).not.toBeNull());
    first.unmount();
    const second = hook(a, null);
    await waitFor(() => expect(second.result.current?.busy).toEqual(['congress']));
    expect(a.openBar).toHaveBeenCalledTimes(1);
  });

  it('says so when the topics or their names can’t load', async () => {
    const down = () => Promise.reject(new Error('down'));
    const { result } = hook(api({ tree: down, topicItems: down }), null);
    await waitFor(() => expect(result.current?.failed).toBe(true));
    expect(result.current!.names.size).toBe(0);
    expect(result.current!.counts.size).toBe(0);
    const other = hook(api({ openBar: down }), null);
    await waitFor(() => expect(other.result.current?.failed).toBe(true));
  });

  it('ignores answers that arrive after unmounting', async () => {
    let answer: (n: TopicNode[]) => void = () => undefined;
    const a = api({ tree: vi.fn(() => new Promise<TopicNode[]>((r) => (answer = r))) });
    const { unmount, result } = hook(a, null);
    unmount();
    await act(async () => answer(TREE));
    expect(result.current).toBeNull();
  });
});

const TABS = [
  { key: 'letters', name: 'Newsletters', busy: false },
  { key: 'topic:congress', name: 'Congress', busy: true },
  { key: 'earlier', name: 'Earlier', busy: false },
];
const none = () => undefined;

describe('TopicBar (specs 113, 121, 137)', () => {
  it('has a tab for each part, then Edit topics, and marks the one being read', () => {
    const onPick = vi.fn();
    const onEdit = vi.fn();
    render(<TopicBar tabs={TABS} current="letters" onPick={onPick} onEdit={onEdit} place="top" />);
    expect(screen.getByRole('navigation', { name: 'Topics' })).toHaveClass('nr-topicbar--top');
    const tabs = screen.getAllByRole('button');
    expect(tabs.map((t) => t.textContent)).toEqual([
      'Newsletters',
      'Congress',
      'Earlier',
      'Edit topics',
    ]);
    expect(tabs.map((t) => t.getAttribute('aria-current'))).toEqual(['true', null, null, null]);
    // The arrow is drawn, and spoken as words (spec 121 FR-011).
    const busy = screen.getByRole('button', { name: 'Congress, busier than usual' });
    expect(busy.querySelector('[data-icon="rising"]')).not.toBeNull();
    expect(tabs[0]!.querySelector('svg')).toBeNull();
    fireEvent.click(busy);
    expect(onPick).toHaveBeenCalledWith('topic:congress');
    fireEvent.click(tabs[3]!);
    expect(onEdit).toHaveBeenCalled();
  });

  it('scrolls the marked tab into view', () => {
    const many = Array.from({ length: 10 }, (_, i) => ({
      key: `t${i}`,
      name: `T${i}`,
      busy: false,
    }));
    const show = (current: string | null) => (
      <TopicBar tabs={many} current={current} onPick={none} onEdit={none} place="pages" />
    );
    const { rerender } = render(show(null));
    const tabs = screen.getAllByRole('button');
    const row = tabs[0]!.parentElement as HTMLElement;
    Object.defineProperty(row, 'clientWidth', { configurable: true, value: 100 });
    tabs.forEach((t, i) => {
      Object.defineProperty(t, 'offsetLeft', { configurable: true, value: i * 80 });
      Object.defineProperty(t, 'offsetWidth', { configurable: true, value: 80 });
    });
    rerender(show('t8'));
    expect(row.scrollLeft).toBe(8 * 80 - 16);
    rerender(show(null));
    expect(row.scrollLeft).toBe(8 * 80 - 16);
  });
});
