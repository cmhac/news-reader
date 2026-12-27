import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { FeedError } from './feedApi';
import {
  isFacet,
  supabaseTopicsApi,
  TooManyTopics,
  topicName,
  topicPaths,
  type TopicNode,
} from './topicsApi';

type Result = { data?: unknown; error?: { message: string; code?: string } | null };

/** A chainable stand-in for supabase-js that records each call and resolves to the next result. */
function fakeClient(results: Result[]) {
  const calls: unknown[][] = [];
  const next = () => {
    const r = results.shift() ?? { data: [] };
    return { data: r.data ?? null, error: r.error ?? null };
  };
  const builder = (): Record<string, unknown> => {
    const b: Record<string, unknown> = {};
    for (const name of ['select', 'order', 'limit', 'eq', 'in', 'delete', 'insert', 'update']) {
      b[name] = (...args: unknown[]) => {
        calls.push([name, ...args]);
        return b;
      };
    }
    b.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
      Promise.resolve(next()).then(resolve, reject);
    return b;
  };
  const client = {
    from: (table: string) => {
      calls.push(['from', table]);
      return builder();
    },
    rpc: (name: string, args?: unknown) => {
      calls.push(['rpc', name, args]);
      return Promise.resolve(next());
    },
  };
  return { client: client as unknown as SupabaseClient, calls };
}

const NODES: TopicNode[] = [
  { code: '15000000', parent: null, level: 1, name: 'Sport' },
  { code: '20000822', parent: '15000000', level: 2, name: 'Football' },
  { code: '11000000', parent: null, level: 1, name: 'Politics' },
];
const names = new Map(NODES.map((n) => [n.code, n]));

describe('topic names and paths', () => {
  it('names topics and facets, falling back to the code', () => {
    expect(isFacet('facet:region:europe')).toBe(true);
    expect(isFacet('15000000')).toBe(false);
    expect(topicName('20000822', names)).toBe('Football');
    expect(topicName('facet:sport-level:pro', names)).toBe('Pro');
    expect(topicName('99999999', names)).toBe('99999999');
  });

  it('splits codes into a main and a second path, leaving out facets and unknown codes', () => {
    expect(
      topicPaths(['15000000', '20000822', 'facet:sport-level:pro', 'x', '11000000'], names),
    ).toEqual([['Sport', 'Football'], ['Politics']]);
    expect(topicPaths([], names)).toEqual([]);
  });
});

describe('supabaseTopicsApi', () => {
  it('works out the bar and counts topics (spec 121)', async () => {
    const { client, calls } = fakeClient([
      { data: [{ topic_id: 'congress', kind: 'busy', place: 1 }] },
      { data: [{ topic_id: 'congress', items: '20', recent_items: '12' }] },
    ]);
    const api = supabaseTopicsApi(client);
    expect(await api.openBar()).toEqual([{ topic: 'congress', kind: 'busy' }]);
    expect(await api.topicItems()).toEqual([{ topic: 'congress', items: 20, recent: 12 }]);
    expect(calls.map((c) => c.slice(0, 2))).toEqual([
      ['rpc', 'open_topic_bar'],
      ['rpc', 'bar_topic_counts'],
    ]);
  });

  it('reads, follows, unfollows and orders topics (spec 121)', async () => {
    const { client, calls } = fakeClient([{ data: [{ topic_id: 'ai' }, { topic_id: 'books' }] }]);
    const api = supabaseTopicsApi(client);
    expect(await api.followed()).toEqual(['ai', 'books']);
    await api.follow('courts');
    await api.unfollow('ai');
    await api.orderFollowed(['courts', 'books']);
    expect(calls).toEqual([
      ['from', 'followed_topics'],
      ['select', 'topic_id'],
      ['order', 'position'],
      ['from', 'followed_topics'],
      ['insert', { topic_id: 'courts' }],
      ['from', 'followed_topics'],
      ['delete'],
      ['eq', 'topic_id', 'ai'],
      ['rpc', 'order_followed_topics', { p_topics: ['courts', 'books'] }],
    ]);
  });

  it('tells the limit of 10 from other failures, and accepts a topic already followed', async () => {
    const { client } = fakeClient([
      { error: { message: 'full', code: '54000' } },
      { error: { message: 'there', code: '23505' } },
      { error: { message: 'down' } },
    ]);
    const api = supabaseTopicsApi(client);
    await expect(api.follow('ai')).rejects.toBeInstanceOf(TooManyTopics);
    await expect(api.follow('ai')).resolves.toBeUndefined();
    await expect(api.follow('ai')).rejects.toBeInstanceOf(FeedError);
  });

  it('loads the tree once, and again after a failure', async () => {
    const row = { code: '15000000', parent_code: null, level: 1, reader_name: 'Sport' };
    const { client, calls } = fakeClient([{ error: { message: 'down' } }, { data: [row] }]);
    const api = supabaseTopicsApi(client);
    await expect(api.tree()).rejects.toBeInstanceOf(FeedError);
    const tree = await api.tree();
    expect(tree).toEqual([{ code: '15000000', parent: null, level: 1, name: 'Sport' }]);
    expect(await api.tree()).toBe(tree);
    expect(calls.filter((c) => c[0] === 'from')).toHaveLength(2);
    expect(calls).toContainEqual(['limit', 2000]);
  });

  it('records and undoes a Wrong topic correction', async () => {
    const { client, calls } = fakeClient([{ data: 'c1' }, { data: null }]);
    const api = supabaseTopicsApi(client);
    expect(await api.correct('i1', null)).toBe('c1');
    await api.undoCorrection('c1');
    expect(calls).toEqual([
      ['rpc', 'correct_topic', { p_item: 'i1', p_code: null }],
      ['from', 'topic_corrections'],
      ['delete'],
      ['eq', 'id', 'c1'],
    ]);
  });

  it('reads a story group in feed order and splits or unsplits an item', async () => {
    const { client, calls } = fakeClient([{ data: [{ id: 'a' }] }, { data: null }, { data: null }]);
    const api = supabaseTopicsApi(client);
    expect(await api.storyItems('g1')).toEqual([{ id: 'a' }]);
    expect(calls).toContainEqual(['eq', 'story_group_id', 'g1']);
    expect(calls).toContainEqual(['order', 'rank_time', { ascending: false }]);
    await api.split('a', 'g1');
    expect(calls).toContainEqual(['insert', { item_id: 'a', group_id: 'g1' }]);
    await api.unsplit('a');
    expect(calls.slice(-3)).toEqual([
      ['from', 'story_group_fixes'],
      ['delete'],
      ['eq', 'item_id', 'a'],
    ]);
  });

  it('names the reader’s newsletter sections on a story, and nothing when there are none', async () => {
    const { client, calls } = fakeClient([
      {
        data: [
          { item_id: 'l1', section_index: 2 },
          { item_id: 'l2', section_index: 0 },
          { item_id: 'gone', section_index: 1 },
        ],
      },
      { data: [{ item_id: 'l1', section_index: 2, anchor: 'Bus lanes' }] },
      {
        data: [
          { id: 'l1', source_name: 'City Notes' },
          { id: 'l2', source_name: null },
        ],
      },
      { data: [] },
    ]);
    const api = supabaseTopicsApi(client);
    expect(await api.storyLetters('g1')).toEqual([
      { itemId: 'l1', section: 2, anchor: 'Bus lanes', sender: 'City Notes' },
      { itemId: 'l2', section: 0, anchor: '', sender: 'A newsletter' },
    ]);
    expect(calls.slice(0, 6)).toEqual([
      ['from', 'story_group_sections'],
      ['select', 'item_id, section_index'],
      ['eq', 'group_id', 'g1'],
      ['order', 'similarity', { ascending: false }],
      ['limit', 5],
      ['from', 'item_section_topics'],
    ]);
    expect(await api.storyLetters('g2')).toEqual([]);
  });

  it('finds the first section of a newsletter on a topic', async () => {
    const { client, calls } = fakeClient([
      {
        data: [
          { section_index: 0, anchor: 'Intro', main_path: ['04000000'], second_path: null },
          { section_index: 1, anchor: 'Games', main_path: ['15000000'] },
          { section_index: 2, anchor: 'Votes', main_path: ['04000000'], second_path: ['11000000'] },
        ],
      },
      { data: [{ section_index: 0, anchor: 'Intro' }] },
    ]);
    const api = supabaseTopicsApi(client);
    expect(await api.sectionAnchor('l1', '11000000')).toBe('Votes');
    expect(calls.slice(0, 3)).toEqual([
      ['from', 'item_section_topics'],
      ['select', 'section_index, anchor, main_path, second_path'],
      ['eq', 'item_id', 'l1'],
    ]);
    expect(await api.sectionAnchor('l1', '15000000')).toBeNull();
  });

  it('says what each part of a newsletter is about (spec 137)', async () => {
    const { client, calls } = fakeClient([
      {
        data: [
          { item_id: 'l1', main_path: ['04000000'], second_path: ['11000000'], weight: 0.75 },
          { item_id: 'l1' },
        ],
      },
    ]);
    const api = supabaseTopicsApi(client);
    expect(await api.letterSections([])).toEqual([]);
    expect(calls).toEqual([]);
    expect(await api.letterSections(['l1'])).toEqual([
      { itemId: 'l1', codes: ['04000000', '11000000'], weight: 0.75 },
      { itemId: 'l1', codes: [], weight: 0 },
    ]);
    expect(calls).toEqual([
      ['from', 'item_section_topics'],
      ['select', 'item_id, main_path, second_path, weight'],
      ['in', 'item_id', ['l1']],
    ]);
  });
});
