import { describe, expect, it } from 'vitest';
import type { TopicPick } from '../data/topicsApi';
import { composeBar } from './composeBar';

const some = (kind: TopicPick['kind'], n: number): TopicPick[] =>
  Array.from({ length: n }, (_, i) => ({ topic: `${kind}-${i + 1}`, kind }));
const follows = (n: number) => Array.from({ length: n }, (_, i) => `own-${i + 1}`);
/** How many tabs of each group are shown, in the order followed, busy, common, main. */
const groups = (followed: string[], busy: number) => {
  const picks = [...some('busy', busy), ...some('common', 4), ...some('main', 17)];
  const tabs = composeBar(followed, picks);
  const kinds = tabs.map((t) => t.topic.split('-')[0]);
  expect(kinds).toEqual(
    [...kinds].sort((a, b) => {
      const order = ['own', 'busy', 'common', 'main'];
      return order.indexOf(a!) - order.indexOf(b!);
    }),
  );
  expect(tabs.filter((t) => t.busy).every((t) => t.topic.startsWith('busy'))).toBe(true);
  return ['own', 'busy', 'common', 'main'].map((k) => kinds.filter((x) => x === k).length);
};

describe('composeBar (spec 121 FR-001, FR-004)', () => {
  // The example table in the spec, plus the two rows either side of the common limit.
  it.each([
    [0, 0, [0, 0, 4, 6]],
    [0, 3, [0, 3, 4, 3]],
    [3, 3, [3, 3, 1, 3]],
    [4, 0, [4, 0, 0, 6]],
    [8, 3, [8, 2, 0, 0]],
    [10, 3, [10, 0, 0, 0]],
  ])('fills 10 places for a reader who follows %i with %i busy', (own, busy, shown) => {
    expect(groups(follows(own), busy)).toEqual(shown);
  });

  it('shows a topic once, in the first group that has it, and never more than 3 busy', () => {
    const picks: TopicPick[] = [
      { topic: 'ai', kind: 'busy' },
      ...some('busy', 4),
      { topic: 'main-1', kind: 'common' },
      ...some('main', 2),
    ];
    expect(composeBar(['ai', 'main-2'], picks)).toEqual([
      { topic: 'ai', busy: false },
      { topic: 'main-2', busy: false },
      { topic: 'busy-1', busy: true },
      { topic: 'busy-2', busy: true },
      { topic: 'busy-3', busy: true },
      { topic: 'main-1', busy: false },
    ]);
  });
});
