import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { TopicNode, TopicPick, TopicsApi } from '../data/topicsApi';
import { TopicBar } from './TopicBar';
import { useTopicBar, type TopicBarState } from './useTopicBar';

const TREE: TopicNode[] = [
  { code: '11000000', parent: null, level: 1, name: 'Politics' },
  { code: 'G', parent: '11000000', level: 2, name: 'Government' },
  { code: '15000000', parent: null, level: 1, name: 'Sport' },
];
const PICKS: TopicPick[] = [
  { topic: 'congress', kind: 'busy' },
  { topic: 'schools', kind: 'common' },
  { topic: '11000000', kind: 'main' },
  { topic: '15000000', kind: 'main' },
];
const TABS = ['ai', 'congress', 'schools', '11000000', '15000000'];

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
const topics = (bar: TopicBarState | null) => bar?.tabs.map((t) => t.topic);

describe('useTopicBar (spec 113, spec 119, spec 121)', () => {
  it('lists followed, busy, common and main topics, with nothing selected', async () => {
    const { result } = hook(api(), null);
    expect(result.current).toBeNull();
    await waitFor(() => expect(topics(result.current)).toEqual(TABS));
    const bar = result.current!;
    expect(bar.tabs.filter((t) => t.busy).map((t) => t.topic)).toEqual(['congress']);
    expect(bar).toMatchObject({ active: null, selectedCount: null, busy: ['congress'] });
    expect([bar.name('ai'), bar.name('11000000'), bar.name('G')]).toEqual([
      'AI',
      'Politics',
      'Government',
    ]);
    expect(['ai', '11000000', 'G', 'nope'].map(bar.followable)).toEqual([true, true, false, false]);
  });

  it('never changes the tabs on a tap or when items arrive, but counts again (FR-002, FR-003)', async () => {
    const a = api();
    const { result, rerender } = hook(a, null);
    await waitFor(() => expect(result.current).not.toBeNull());
    const before = result.current!.tabs;
    rerender({ s: '11000000', v: 0 });
    expect(result.current!.tabs).toBe(before);
    expect(result.current).toMatchObject({ active: '11000000', selectedCount: 5 });
    rerender({ s: '11000000', v: 1 });
    await waitFor(() => expect(a.topicItems).toHaveBeenCalledTimes(2));
    expect(result.current!.tabs).toBe(before);
    expect(a.openBar).toHaveBeenCalledTimes(1);
  });

  it('stays the same on another screen and back', async () => {
    const a = api();
    const first = hook(a, null);
    await waitFor(() => expect(first.result.current).not.toBeNull());
    first.unmount();
    const second = hook(a, null);
    await waitFor(() => expect(topics(second.result.current)).toEqual(TABS));
    expect(a.openBar).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['congress', 'congress'],
    ['elections', '11000000'],
    ['G', '11000000'],
    ['facet:sport-level:pro', '15000000'],
    ['books', null],
    ['facet:region:asia', null],
    ['nope', null],
  ])('marks %s, or the main topic holding it when that is in the bar', async (selected, active) => {
    const { result } = hook(api(), selected);
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(result.current!.active).toBe(active);
    expect(result.current!.selectedCount).toBeNull();
  });

  it('still shows the topics when the tree or the counts fail', async () => {
    const down = () => Promise.reject(new Error('down'));
    const { result } = hook(api({ tree: down, topicItems: down }), null);
    await waitFor(() => expect(topics(result.current)).toEqual(TABS));
    expect(result.current!.names.size).toBe(0);
    expect(result.current!.counts.size).toBe(0);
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

const bar = (over: Partial<TopicBarState> = {}): TopicBarState => ({
  tabs: [
    { topic: 'congress', busy: true },
    { topic: '11000000', busy: false },
  ],
  active: null,
  names: new Map(),
  name: (topic) => ({ congress: 'Congress', '11000000': 'Politics' })[topic] ?? topic,
  selectedCount: null,
  counts: new Map(),
  busy: ['congress'],
  followed: [],
  followable: () => true,
  store: {} as TopicBarState['store'],
  ...over,
});
const none = () => undefined;

describe('TopicBar (spec 113, spec 119, spec 121)', () => {
  it('shows All, topic names without counts, then Edit topics, and picks a topic', () => {
    const onPick = vi.fn();
    const onEdit = vi.fn();
    render(<TopicBar bar={bar()} selected={null} onPick={onPick} onEdit={onEdit} place="bottom" />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(3);
    expect(tabs[0]).toHaveTextContent(/^All$/);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    // The arrow is drawn, and spoken as words (FR-011).
    const busy = screen.getByRole('tab', { name: 'Congress, busier than usual' });
    expect(busy.querySelector('[data-icon="rising"]')).not.toBeNull();
    expect(tabs[2]!.querySelector('svg')).toBeNull();
    fireEvent.click(tabs[2]!);
    expect(onPick).toHaveBeenCalledWith('11000000');
    fireEvent.click(tabs[0]!);
    expect(onPick).toHaveBeenLastCalledWith(null);
    const edit = screen.getByRole('button', { name: 'Edit topics' });
    expect(tabs[2]!.compareDocumentPosition(edit)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    fireEvent.click(edit);
    expect(onEdit).toHaveBeenCalled();
  });

  it('marks the holding topic and widens to it on a tap', () => {
    const onPick = vi.fn();
    const held = bar({ active: '11000000' });
    render(<TopicBar bar={held} selected="G" onPick={onPick} onEdit={none} place="top" />);
    expect(screen.getByRole('navigation', { name: 'Topics' })).toHaveClass('nr-topicbar--top');
    expect(screen.getByRole('tab', { name: 'All' })).toHaveAttribute('aria-selected', 'false');
    const politics = screen.getByRole('tab', { name: 'Politics' });
    expect(politics).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(politics);
    expect(onPick).toHaveBeenCalledWith('11000000');
  });

  it('scrolls the selected tab into view', () => {
    const many = Array.from({ length: 10 }, (_, i) => ({ topic: `t${i}`, busy: false }));
    const show = (active: string | null, selected: string | null) => (
      <TopicBar
        bar={bar({ tabs: many, active })}
        selected={selected}
        onPick={none}
        onEdit={none}
        place="pages"
      />
    );
    const { rerender } = render(show(null, null));
    const row = screen.getByRole('tablist').parentElement as HTMLElement;
    Object.defineProperty(row, 'clientWidth', { configurable: true, value: 100 });
    screen.getAllByRole('tab').forEach((t, i) => {
      Object.defineProperty(t, 'offsetLeft', { configurable: true, value: i * 80 });
      Object.defineProperty(t, 'offsetWidth', { configurable: true, value: 80 });
    });
    rerender(show('t8', 't8'));
    expect(row.scrollLeft).toBe(9 * 80 - 16);
    rerender(show('t8', 't8'));
    rerender(show(null, 'nope'));
    expect(row.scrollLeft).toBe(9 * 80 - 16);
  });
});
