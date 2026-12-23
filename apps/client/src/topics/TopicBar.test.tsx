import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { TopicCount, TopicNode, TopicsApi } from '../data/topicsApi';
import { TopicBar } from './TopicBar';
import { useTopicBar, type TopicBarState } from './useTopicBar';

const TREE: TopicNode[] = [
  { code: 'P', parent: null, level: 1, name: 'Politics' },
  { code: 'G', parent: 'P', level: 2, name: 'Government' },
  { code: 'E', parent: 'P', level: 2, name: 'Election' },
  { code: '15000000', parent: null, level: 1, name: 'Sport' },
];
const COUNTS: TopicCount[] = [
  { code: 'P', name: 'Politics', items: 5 },
  { code: '15000000', name: 'Sport', items: 2 },
];

function api(over: Partial<TopicsApi> = {}): TopicsApi {
  return {
    tree: vi.fn(async () => TREE),
    counts: vi.fn(async () => COUNTS),
    ...over,
  } as unknown as TopicsApi;
}

const hook = (a: TopicsApi, selected: string | null, version = 0) =>
  renderHook(({ s, v }) => useTopicBar(a, s, v), { initialProps: { s: selected, v: version } });

describe('useTopicBar (spec 113, spec 119)', () => {
  it('lists the top-level topics, most items first, with nothing selected', async () => {
    const { result } = hook(api(), null);
    expect(result.current).toBeNull();
    await waitFor(() => expect(result.current).not.toBeNull());
    const bar = result.current!;
    expect(bar.tabs.map((t) => t.code)).toEqual(['P', '15000000']);
    expect(bar.active).toBeNull();
    expect(bar.selectedCount).toBeNull();
    expect(bar.name('P')).toBe('Politics');
  });

  it('keeps the same tabs when a topic with narrower ones is picked', async () => {
    const a = api();
    const { result, rerender } = hook(a, null);
    await waitFor(() => expect(result.current).not.toBeNull());
    const before = result.current!.tabs;
    rerender({ s: 'P', v: 0 });
    expect(result.current!.tabs).toBe(before);
    expect(result.current!.active).toBe('P');
    expect(result.current!.selectedCount).toBe(5);
    expect(a.counts).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['G', 'P'],
    ['facet:sport-level:pro', '15000000'],
    ['facet:region:asia', null],
    ['nope', null],
  ])('marks the top-level topic holding %s', async (selected, active) => {
    const { result } = hook(api(), selected);
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(result.current!.active).toBe(active);
    expect(result.current!.selectedCount).toBeNull();
  });

  it('shows no tabs when the tree or counts fail, and reloads on a new version', async () => {
    const failing = api({ tree: vi.fn(async () => Promise.reject(new Error('x'))) });
    const { result } = hook(failing, null);
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(result.current!.names.size).toBe(0);

    const counts = vi.fn(async () => Promise.reject(new Error('x')));
    const a = api({ counts } as Partial<TopicsApi>);
    const r2 = hook(a, null);
    await waitFor(() => expect(r2.result.current?.tabs).toEqual([]));
    const calls = counts.mock.calls.length;
    r2.rerender({ s: null, v: 1 });
    await waitFor(() => expect(counts.mock.calls.length).toBeGreaterThan(calls));
  });

  it('ignores answers that arrive after unmounting', async () => {
    let answer: (n: TopicNode[]) => void = () => undefined;
    const a = api({ tree: vi.fn(() => new Promise<TopicNode[]>((r) => (answer = r))) });
    const { unmount } = hook(a, null);
    unmount();
    await act(async () => answer(TREE));
    expect(a.counts).not.toHaveBeenCalled();
  });
});

const bar = (over: Partial<TopicBarState> = {}): TopicBarState => ({
  tabs: COUNTS,
  active: null,
  names: new Map(TREE.map((n) => [n.code, n])),
  name: (code) => TREE.find((n) => n.code === code)?.name ?? code,
  selectedCount: null,
  ...over,
});

describe('TopicBar (spec 113, spec 119)', () => {
  it('shows All then topic names only, no counts, and picks a topic', () => {
    const onPick = vi.fn();
    render(<TopicBar bar={bar()} selected={null} onPick={onPick} place="bottom" />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(['All', 'Politics', 'Sport']);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(tabs[1]!);
    expect(onPick).toHaveBeenCalledWith('P');
    fireEvent.click(tabs[0]!);
    expect(onPick).toHaveBeenLastCalledWith(null);
  });

  it('marks the holding topic, with no back arrow, and widens to it on a tap', () => {
    const onPick = vi.fn();
    render(<TopicBar bar={bar({ active: 'P' })} selected="G" onPick={onPick} place="top" />);
    expect(screen.getByRole('navigation', { name: 'Topics' })).toHaveClass('nr-topicbar--top');
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('tab', { name: 'All' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('tab', { name: 'Politics' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('tab', { name: 'Politics' }));
    expect(onPick).toHaveBeenCalledWith('P');
  });

  it('keeps All when a topic is picked and no topics load', () => {
    render(<TopicBar bar={bar({ tabs: [] })} selected="P" onPick={vi.fn()} place="top" />);
    expect(screen.getAllByRole('tab')).toHaveLength(1);
  });

  it('draws nothing with no topics, and scrolls the selected tab into view', () => {
    const { container, rerender } = render(
      <TopicBar bar={bar({ tabs: [] })} selected={null} onPick={vi.fn()} place="pages" />,
    );
    expect(container).toBeEmptyDOMElement();
    const many = Array.from({ length: 12 }, (_, i) => ({ code: `t${i}`, name: `T${i}`, items: 1 }));
    rerender(<TopicBar bar={bar({ tabs: many })} selected={null} onPick={vi.fn()} place="pages" />);
    const row = screen.getByRole('tablist');
    Object.defineProperty(row, 'clientWidth', { configurable: true, value: 100 });
    screen.getAllByRole('tab').forEach((t, i) => {
      Object.defineProperty(t, 'offsetLeft', { configurable: true, value: i * 80 });
      Object.defineProperty(t, 'offsetWidth', { configurable: true, value: 80 });
    });
    rerender(
      <TopicBar
        bar={bar({ tabs: many, active: 't9' })}
        selected="t9"
        onPick={vi.fn()}
        place="pages"
      />,
    );
    expect(row.scrollLeft).toBe(10 * 80 - 16);
    rerender(
      <TopicBar
        bar={bar({ tabs: many, active: 't9' })}
        selected="t9"
        onPick={vi.fn()}
        place="pages"
      />,
    );
    rerender(<TopicBar bar={bar({ tabs: many })} selected="nope" onPick={vi.fn()} place="pages" />);
    expect(row.scrollLeft).toBe(10 * 80 - 16);
  });
});
