import list from '@news-reader/contracts/data/short-topics.json' with { type: 'json' };

/** One of the specific topics readers can follow (spec 121): a plain name over one or more codes. */
export interface ShortTopic {
  id: string;
  name: string;
  /** The topic tree codes it covers; an item with any of them is in the topic. */
  codes: readonly string[];
  /** The main topic it belongs to. */
  main: string;
  /** The short topic it is part of, if any. */
  inside: string | null;
  /** Offered in setup. */
  setup: boolean;
}

export const SHORT_TOPICS: readonly ShortTopic[] = list;

const byId = new Map(SHORT_TOPICS.map((t) => [t.id, t]));

/** The short topic with this id, or undefined for a main topic or any other code. */
export const shortTopic = (topic: string): ShortTopic | undefined => byId.get(topic);

/** The codes an item may carry to be in `topic`: a short topic's own codes, or the code itself. */
export const codesOf = (topic: string): readonly string[] => byId.get(topic)?.codes ?? [topic];

/** Whether readers can follow `topic`: the short list, and every main topic. */
export const canFollow = (topic: string, isMain: boolean): boolean => isMain || byId.has(topic);
