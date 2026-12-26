// The short topic list of the topic bar (spec 121): real codes, one name each, right parents.
import { describe, expect, it } from 'vitest';
import tree from '../data/topic-tree.json' with { type: 'json' };
import list from '../data/short-topics.json' with { type: 'json' };

const nodes = new Map(tree.topics.map((t) => [t.code, t]));
const pathOf = (code: string): string[] => {
  const parent = nodes.get(code)?.parent;
  return parent ? [code, ...pathOf(parent)] : [code];
};

describe('the short topic list', () => {
  it('has 48 topics, each id and name once', () => {
    expect(list).toHaveLength(48);
    expect(new Set(list.map((t) => t.id)).size).toBe(48);
    expect(new Set(list.map((t) => t.name)).size).toBe(48);
  });

  it('uses codes from the topic tree, below the main topics', () => {
    const codes = list.flatMap((t) => t.codes);
    expect(codes.filter((c) => !nodes.get(c)?.parent)).toEqual([]);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('names the main topic of its first code', () => {
    for (const topic of list) expect(pathOf(topic.codes[0]!).at(-1), topic.name).toBe(topic.main);
  });

  it('says which broader short topic holds it', () => {
    for (const topic of list) {
      const above = topic.codes.flatMap((c) => pathOf(c).slice(1));
      const holder = list.find((t) => t !== topic && t.codes.some((c) => above.includes(c)));
      expect(topic.inside, topic.name).toBe(holder?.id ?? null);
    }
  });
});
