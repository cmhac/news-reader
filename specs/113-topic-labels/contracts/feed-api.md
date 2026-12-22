# Contract: client data calls

Implemented by the Supabase backend (`data/feedApi.ts`, `data/adminApi.ts`) and the demo backend (`data/demoApi.ts`, `demoAdmin.ts`) alike.

## Filter

```ts
type Filter =
  | { kind: 'all'; topic?: string }          // topic = a topic or facet code
  | { kind: 'source'; id: string }
  | { kind: 'sender'; id: string };
```

URL: `?topic=<code>` (the deepest picked code; the bar works out its parent from `topics`). `page()` with a topic adds `contains('topics', [code])` and keeps `story_folded = false`; source and sender filters never fold (FR-030).

## FeedApi additions

```ts
topicCounts(parent?: string): Promise<TopicCount[]>;        // feed_topic_counts
topicNames(): Promise<Map<string, TopicName>>;               // topics table, cached per session
topicDetail(itemId: string): Promise<TopicDetail>;           // item_topic_detail
correctTopic(itemId: string, code: string | null, section?: number): Promise<{ correctionId: string }>;
undoCorrection(correctionId: string): Promise<void>;
storyItems(groupId: string): Promise<{ entries: FeedEntry[]; letters: StoryLetter[] }>;
splitStory(itemId: string): Promise<void>;
unsplitStory(itemId: string): Promise<void>;
```

`TopicCount = { code: string; name: string; items: number }`; `TopicName = { name: string; parent: string | null; level: number }`; `StoryLetter = { itemId: string; section: number; senderName: string }`.

## AdminApi additions

```ts
topicSettings(): Promise<{ shownModel: 'heavy' | 'distilled'; corrections7d: number; labelled: Record<'heavy' | 'distilled', { items: number; lastRun: string | null }> }>;
setShownModel(model: 'heavy' | 'distilled'): Promise<void>;
```

## Letter opening (FR-019)

`openEntry(entry, { topic })` passes the topic; the letter screen asks `topicDetail` for the first section carrying it and scrolls to its anchor with the find-in-letter text search (spec 109), without marking the text.
