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
const COUNTS: Record<string, TopicCount[]> = {
  '': [
    { code: 'P', name: 'Politics', items: 5 },
    { code: '15000000', name: 'Sport', items: 2 },
  ],
  P: [
    { code: 'G', name: 'Government', items: 3 },
    { code: 'E', name: 'Election', items: 1 },
  ],
  '15000000': [{ code: 'facet:sport-level:pro', name: 'Pro', items: 2 }],
};

function api(over: Partial<TopicsApi> = {}): TopicsApi {
  return {
    tree: vi.fn(async () => TREE),
    counts: vi.fn(async (parent: string | null) => COUNTS[parent ?? ''] ?? []),
    ...over,
  } as unknown as TopicsApi;
}

const hook = (a: TopicsApi, selected: string | null, version = 0) =>
  renderHook(({ s, v }) => useTopicBar(a, s, v), { initialProps: { s: selected, v: version } });

describe('useTopicBar (spec 113)', () => {
  it('lists the top-level topics, most items first, with nothing selected', async () => {
    const { result } = hook(api(), null);
    expect(result.current).toBeNull();
    await waitFor(() => expect(result.current).not.toBeNull());
    const bar = result.current!;
    expect(bar.level).toBeNull();
    expect(bar.tabs.map((t) => t.code)).toEqual(['P', '15000000']);
    expect(bar.back).toBeNull();
    expect(bar.selectedCount).toBeNull();
    expect(bar.name('P')).toBe('Politics');
  });

  it('lists narrower topics under a picked topic, with the back arrow going up', async () => {
    const { result } = hook(api(), 'P');
    await waitFor(() => expect(result.current?.level).toBe('P'));
    expect(result.current!.tabs.map((t) => t.code)).toEqual(['G', 'E']);
    expect(result.current!.back).toBeNull();
    expect(result.current!.selectedCount).toBe(5);
  });

  it('keeps the siblings of a topic without narrower ones, back going to its parent', async () => {
    const { result } = hook(api(), 'G');
    await waitFor(() => expect(result.current?.level).toBe('P'));
    expect(result.current!.back).toBe('P');
    expect(result.current!.selectedCount).toBe(3);
  });

  it('puts a sports-level facet under Sport', async () => {
    const { result } = hook(api(), 'facet:sport-level:pro');
    await waitFor(() => expect(result.current?.level).toBe('15000000'));
    expect(result.current!.back).toBe('15000000');
  });

  it('falls back to the top level for an unknown topic', async () => {
    const { result } = hook(api(), 'nope');
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(result.current!.level).toBeNull();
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
  level: null,
  tabs: COUNTS['']!,
  names: new Map(TREE.map((n) => [n.code, n])),
  name: (code) => TREE.find((n) => n.code === code)?.name ?? code,
  back: null,
  selectedCount: null,
  ...over,
});

describe('TopicBar (spec 113)', () => {
  it('shows All then topic names only, no counts, and picks a topic', () => {
    const onPick = vi.fn();
    render(<TopicBar bar={bar()} selected={null} onPick={onPick} place="bottom" />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(['All', 'Politics', 'Sport']);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('button', { name: 'All topics' })).toBeNull();
    fireEvent.click(tabs[1]!);
    expect(onPick).toHaveBeenCalledWith('P');
    fireEvent.click(tabs[0]!);
    expect(onPick).toHaveBeenLastCalledWith(null);
  });

  it('under a topic, shows All <topic>, narrower topics and a back arrow', () => {
    const onPick = vi.fn();
    render(
      <TopicBar
        bar={bar({ level: 'P', tabs: COUNTS.P!, back: 'P' })}
        selected="G"
        onPick={onPick}
        place="top"
      />,
    );
    expect(screen.getByRole('navigation', { name: 'Topics' })).toHaveClass('nr-topicbar--top');
    expect(screen.getByRole('tab', { name: 'All Politics' })).toHaveAttribute(
      'aria-selected',
      'false',
    );
    expect(screen.getByRole('tab', { name: 'Government' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'All topics' }));
    expect(onPick).toHaveBeenCalledWith('P');
    fireEvent.click(screen.getByRole('tab', { name: 'All Politics' }));
    expect(onPick).toHaveBeenLastCalledWith('P');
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
    rerender(<TopicBar bar={bar({ tabs: many })} selected="t9" onPick={vi.fn()} place="pages" />);
    expect(row.scrollLeft).toBe(10 * 80 - 16);
    rerender(<TopicBar bar={bar({ tabs: many })} selected="t9" onPick={vi.fn()} place="pages" />);
    rerender(<TopicBar bar={bar({ tabs: many })} selected="nope" onPick={vi.fn()} place="pages" />);
    expect(row.scrollLeft).toBe(10 * 80 - 16);
  });
});
