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
  lines: [],
  rows: [view('a'), view('b')],
  rest: 0,
  days: false,
  ...over,
});
const draw = (groups: Group[], onTopic = vi.fn()) => {
  const parts = feedParts({
    groups,
    row: (item) => <p>{item.id}</p>,
    line: (item) => <p>line {item.id}</p>,
    onTopic,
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
  return { parts, onTopic };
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

  it('has a plain heading for a part that isn’t a topic', () => {
    draw([group({ key: 'latest', name: 'Latest', topic: null, rest: 3 })]);
    expect(screen.getByRole('heading', { name: 'Latest' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('counts only the unread newsletters', () => {
    const line = (id: string) => toView(letter(id, 1), new Date(AT));
    const read = line('r');
    read.model = { ...read.model, read: true };
    draw([
      group({
        key: 'letters',
        name: 'Newsletters',
        topic: null,
        rows: [],
        lines: [line('n'), read, { ...line('h'), hidden: true }],
      }),
    ]);
    expect(screen.getByRole('heading')).toHaveTextContent('Unread newsletters1');
    expect(screen.getByText('line n')).toBeInTheDocument();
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
