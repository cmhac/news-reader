import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AT, letter, story } from '../../tests/entries';
import { toView } from '../feed/model';
import { dayHeading, feedParts, rowKeys } from './feedBlocks';
import type { Group } from './groups';

const view = (id: string, day: string | null = null) => ({
  ...toView(story(id, 1), new Date(AT)),
  day,
});
const group = (over: Partial<Group>): Group => ({
  key: 'topic:sport',
  name: 'Sport',
  topic: 'sport',
  busy: false,
  part: null,
  note: null,
  all: false,
  lines: [],
  rows: [view('a'), view('b')],
  rest: 0,
  days: false,
  trend: null,
  ...over,
});
const draw = (groups: Group[], onTopic = vi.fn(), onLetters = vi.fn()) => {
  const parts = feedParts({
    groups,
    row: (item) => <p>{item.id}</p>,
    line: (item) => <p>line {item.id}</p>,
    trend: (trend) => <p>card {trend.name}</p>,
    onTopic,
    onLetters,
  });
  render(
    <>
      {parts.map((part) => (
        <section key={part.key} aria-labelledby={part.headingId ?? undefined}>
          {part.blocks.map((b) => (
            <div key={b.key}>{b.node}</div>
          ))}
        </section>
      ))}
    </>,
  );
  return { parts, onTopic, onLetters };
};

describe('feedParts', () => {
  it('opens the topic from its heading and from the line under its last item', () => {
    const { parts, onTopic } = draw([group({ rest: 3 })]);
    expect(screen.getByRole('region', { name: 'Sport' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sport' }));
    fireEvent.click(screen.getByRole('button', { name: '3 more in Sport' }));
    expect(onTopic.mock.calls).toEqual([['sport'], ['sport']]);
    expect(parts[0]!.blocks.map((b) => b.key)).toEqual(rowKeys(group({ rest: 3 })));
  });

  it('puts a trend card among the rows (spec 141)', () => {
    const trend = { id: 't', name: 'Moon', rows: [], count: 2, after: 1 };
    const { parts } = draw([group({ trend })]);
    expect(screen.getByText('card Moon')).toBeInTheDocument();
    expect(parts[0]!.blocks.map((b) => b.key)).toEqual(['a', 'trend:t', 'b']);
    expect(rowKeys(group({ trend }))).toEqual(['a', 'trend:t', 'b']);
  });

  it('has a plain heading for a part that isn’t a topic', () => {
    draw([group({ key: 'latest', name: 'Latest', topic: null, rest: 3 })]);
    expect(screen.getByRole('heading', { name: 'Latest' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });

  const line = (id: string) => toView(letter(id, 1), new Date(AT));
  const letters = group({
    key: 'letters',
    name: 'Newsletters',
    part: 'letters',
    note: '1 unread',
    topic: null,
    rows: [line('n')],
    lines: [line('o'), line('p')],
    all: true,
  });

  it('heads the newsletters, then Earlier, and opens them all', () => {
    const { parts, onLetters } = draw([letters]);
    const part = screen.getByRole('region', { name: 'Newsletters 1 unread' });
    expect(part).toHaveTextContent(/^Newsletters 1 unreadnEarlierline oline pAll newsletters$/);
    expect(screen.getByRole('heading', { name: 'Earlier', level: 3 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'All newsletters' }));
    expect(onLetters).toHaveBeenCalledOnce();
    expect(parts[0]!.blocks.map((b) => b.key)).toEqual(rowKeys(letters));
  });

  it('puts sections and days one level under the two headings', () => {
    const latest = group({ key: 'latest', name: 'Latest', topic: null, part: 'articles' });
    const earlier = group({ key: 'earlier', name: 'Earlier', topic: null, days: true });
    draw([{ ...letters, note: null, lines: [], all: false }, latest, earlier]);
    const levels = screen.getAllByRole('heading').map((h) => [h.tagName, h.textContent]);
    expect(levels).toEqual([
      ['H2', 'Newsletters'],
      ['H2', 'Articles'],
      ['H3', 'Latest'],
      ['H3', 'Earlier'],
      ['H4', 'Today'],
    ]);
    expect(screen.getByRole('region', { name: 'Latest' })).toBeInTheDocument();
  });

  it('heads a topic’s articles, with its days under them', () => {
    const all = group({ key: 'all', name: null, topic: null, part: 'articles', days: true });
    draw([letters, all]);
    expect(screen.getByRole('region', { name: 'Articles' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Today', level: 3 })).toBeInTheDocument();
  });

  it('has no headings for newsletters on their own', () => {
    draw([{ ...letters, part: null, note: null, lines: [], all: false }]);
    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('labels each day once, "Today" only under other parts', () => {
    const rows = [view('a'), view('b'), view('c', 'Yesterday'), view('d', 'Yesterday')];
    const list = group({ key: 'all', name: null, topic: null, days: true, rows });
    draw([list]);
    expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual(['Yesterday']);
    expect(dayHeading(undefined, null)).toBe('Today');
    expect(dayHeading(null, null)).toBeNull();
    expect(dayHeading('Yesterday', 'Yesterday')).toBeNull();
  });
});
