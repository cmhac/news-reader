import type { FeedEntry, TopicPickKind } from '@news-reader/contracts';
import type { SupabaseClient } from '@supabase/supabase-js';
import { codesOf } from '../topics/shortTopics';
import { check, run } from './feedApi';

/** A topic the bar shows by itself, and why (spec 121). In the order the bar shows them. */
export interface BarPick {
  topic: string;
  kind: TopicPickKind | 'main';
}

/** How many items a topic has in the reader's feed. */
export interface TopicItems {
  topic: string;
  /** In the last 7 days. */
  items: number;
  /** In the last 2 days. */
  recent: number;
}

/** The reader already follows as many topics as they can. */
export class TooManyTopics extends Error {}

/** One node of the topic tree, with the name readers see. */
export interface TopicNode {
  code: string;
  parent: string | null;
  level: number;
  name: string;
}

/** Topic labels and story groups: the topic bar, Wrong topic, Not the same story. */
export interface TopicsApi {
  /** Works out the bar's automatic topics, as the feed is opened (spec 121). */
  openBar(): Promise<BarPick[]>;
  /** Items in each topic readers can follow. Changes nothing. */
  topicItems(): Promise<TopicItems[]>;
  /** The topics the reader follows, in their order. */
  followed(): Promise<string[]>;
  /** Adds a topic at the end. Fails with TooManyTopics at the limit. */
  follow(topic: string): Promise<void>;
  unfollow(topic: string): Promise<void>;
  orderFollowed(topics: readonly string[]): Promise<void>;
  /** The whole tree, for names and the Wrong topic sheet. Loaded once. */
  tree(): Promise<TopicNode[]>;
  /** Records the reader's pick (null = none of these fit) and returns the correction's id. */
  correct(itemId: string, code: string | null): Promise<string>;
  /** Takes a correction back (allowed for 10 minutes). */
  undoCorrection(id: string): Promise<void>;
  /** Every item of a story group in the reader's feed, in feed order. */
  storyItems(groupId: string): Promise<FeedEntry[]>;
  /** Not the same story: takes the item out of its fold for this reader. */
  split(itemId: string, groupId: string): Promise<void>;
  unsplit(itemId: string): Promise<void>;
  /** The reader's newsletter sections on the story, for the fold (FR-028). */
  storyLetters(groupId: string): Promise<StoryLetter[]>;
  /** The opening words of a newsletter's first section on a topic, to open it there (FR-019). */
  sectionAnchor(itemId: string, topic: string): Promise<string | null>;
  /** What each part of these newsletters is about, and how much of the issue it is (spec 137). */
  letterSections(itemIds: readonly string[]): Promise<LetterSection[]>;
}

/** One part of a newsletter: its topic codes, and its share of the issue from 0 to 1. */
export interface LetterSection {
  itemId: string;
  codes: readonly string[];
  weight: number;
}

/** One of the reader's newsletter sections on a story (spec 113 FR-028). */
export interface StoryLetter {
  itemId: string;
  section: number;
  /** The section's opening words, where the letter opens. */
  anchor: string;
  sender: string;
}

const FACET_NAMES: Record<string, string> = {
  'facet:sport-level:pro': 'Pro',
  'facet:sport-level:college': 'College',
  'facet:sport-level:high-school': 'High school',
  'facet:region:middle-east': 'Middle East',
  'facet:region:europe': 'Europe',
  'facet:region:asia': 'Asia',
  'facet:region:latin-america': 'Latin America',
  'facet:region:africa': 'Africa',
  'facet:region:canada': 'Canada',
  'facet:region:oceania': 'Oceania',
};

export const isFacet = (code: string): boolean => code.startsWith('facet:');

/** The reader name of a topic or facet, from the tree (the code itself when unknown). */
export const topicName = (code: string, names: ReadonlyMap<string, TopicNode>): string =>
  FACET_NAMES[code] ?? names.get(code)?.name ?? code;

/** "Sport › Football" paths for an item's topic codes (main path, second path), facets left out. */
export function topicPaths(codes: readonly string[], names: ReadonlyMap<string, TopicNode>) {
  const paths: string[][] = [];
  let current: string[] = [];
  for (const code of codes) {
    if (isFacet(code)) continue;
    const node = names.get(code);
    if (!node) continue;
    if (node.level === 1 && current.length > 0) {
      paths.push(current);
      current = [];
    }
    current.push(node.name);
  }
  if (current.length > 0) paths.push(current);
  return paths;
}

/** Postgres codes: a limit passed (the 10-topic trigger), and a row that is already there. */
const LIMIT_PASSED = '54000';
const ALREADY_THERE = '23505';
/** The most newsletters asked about in one request, so its address stays short. */
const MAX_LETTERS = 100;

interface PickRow {
  topic_id: string;
  kind: BarPick['kind'];
}
interface ItemsRow {
  topic_id: string;
  items: number;
  recent_items: number;
}
interface SectionRow {
  item_id: string;
  section_index: number;
  anchor?: string;
  main_path?: string[];
  second_path?: string[] | null;
  weight?: number;
}
interface NodeRow {
  code: string;
  parent_code: string | null;
  level: number;
  reader_name: string;
}
export function supabaseTopicsApi(client: SupabaseClient): TopicsApi {
  let tree: Promise<TopicNode[]> | null = null;
  return {
    openBar: () =>
      run(async () => {
        const rows = check(await client.rpc('open_topic_bar')) as PickRow[];
        return rows.map((r) => ({ topic: r.topic_id, kind: r.kind }));
      }),
    topicItems: () =>
      run(async () => {
        const rows = check(await client.rpc('bar_topic_counts')) as ItemsRow[];
        return rows.map((r) => ({
          topic: r.topic_id,
          items: Number(r.items),
          recent: Number(r.recent_items),
        }));
      }),
    followed: () =>
      run(async () => {
        const rows = check(
          await client.from('followed_topics').select('topic_id').order('position'),
        ) as { topic_id: string }[];
        return rows.map((r) => r.topic_id);
      }),
    follow: async (topic) => {
      const result = await client.from('followed_topics').insert({ topic_id: topic });
      if (result.error?.code === LIMIT_PASSED) throw new TooManyTopics();
      // Already followed on another device is what the reader asked for.
      if (result.error?.code !== ALREADY_THERE) check(result);
    },
    unfollow: (topic) =>
      run(async () => {
        check(await client.from('followed_topics').delete().eq('topic_id', topic));
      }),
    orderFollowed: (topics) =>
      run(async () => {
        check(await client.rpc('order_followed_topics', { p_topics: topics }));
      }),
    tree: () => {
      tree ??= run(async () => {
        const rows = check(
          await client
            .from('topics')
            .select('code, parent_code, level, reader_name')
            .order('level')
            .order('code')
            .limit(2000),
        ) as NodeRow[];
        return rows.map((r) => ({
          code: r.code,
          parent: r.parent_code,
          level: r.level,
          name: r.reader_name,
        }));
      });
      tree.catch(() => {
        tree = null;
      });
      return tree;
    },
    correct: (itemId, code) =>
      run(
        async () =>
          check(await client.rpc('correct_topic', { p_item: itemId, p_code: code })) as string,
      ),
    undoCorrection: (id) =>
      run(async () => {
        check(await client.from('topic_corrections').delete().eq('id', id));
      }),
    storyItems: (groupId) =>
      run(
        async () =>
          check(
            await client
              .from('feed_items')
              .select('*')
              .eq('story_group_id', groupId)
              .eq('item_hidden', false)
              .eq('hidden', false)
              .order('rank_time', { ascending: false })
              .order('id', { ascending: false })
              .limit(50),
          ) as FeedEntry[],
      ),
    split: (itemId, groupId) =>
      run(async () => {
        check(
          await client.from('story_group_fixes').insert({ item_id: itemId, group_id: groupId }),
        );
      }),
    unsplit: (itemId) =>
      run(async () => {
        check(await client.from('story_group_fixes').delete().eq('item_id', itemId));
      }),
    storyLetters: (groupId) =>
      run(async () => {
        const matches = check(
          await client
            .from('story_group_sections')
            .select('item_id, section_index')
            .eq('group_id', groupId)
            .order('similarity', { ascending: false })
            .limit(5),
        ) as SectionRow[];
        if (matches.length === 0) return [];
        const ids = [...new Set(matches.map((m) => m.item_id))];
        const [anchors, letters] = await Promise.all([
          (async () =>
            check(
              await client
                .from('item_section_topics')
                .select('item_id, section_index, anchor')
                .in('item_id', ids),
            ) as SectionRow[])(),
          (async () =>
            check(await client.from('feed_items').select('id, source_name').in('id', ids)) as {
              id: string;
              source_name: string | null;
            }[])(),
        ]);
        return matches.flatMap((m) => {
          const letter = letters.find((l) => l.id === m.item_id);
          if (!letter) return [];
          const anchor =
            anchors.find((a) => a.item_id === m.item_id && a.section_index === m.section_index)
              ?.anchor ?? '';
          return [
            {
              itemId: m.item_id,
              section: m.section_index,
              anchor,
              sender: letter.source_name ?? 'A newsletter',
            },
          ];
        });
      }),
    sectionAnchor: (itemId, topic) =>
      run(async () => {
        const rows = check(
          await client
            .from('item_section_topics')
            .select('section_index, anchor, main_path, second_path')
            .eq('item_id', itemId)
            .order('section_index')
            .limit(500),
        ) as SectionRow[];
        const codes = codesOf(topic);
        const hit = rows.find((r) =>
          [...(r.main_path ?? []), ...(r.second_path ?? [])].some((c) => codes.includes(c)),
        );
        return hit?.anchor ?? null;
      }),
    letterSections: (itemIds) =>
      run(async () => {
        if (itemIds.length === 0) return [];
        const rows = check(
          await client
            .from('item_section_topics')
            .select('item_id, main_path, second_path, weight')
            .in('item_id', itemIds.slice(0, MAX_LETTERS)),
        ) as SectionRow[];
        return rows.map((r) => ({
          itemId: r.item_id,
          codes: [...(r.main_path ?? []), ...(r.second_path ?? [])],
          weight: r.weight ?? 0,
        }));
      }),
  };
}
