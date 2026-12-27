import { useSyncExternalStore } from 'react';
import { TooManyTopics, type BarPick, type TopicsApi } from '../data/topicsApi';

/** The most topics a reader can follow (spec 121 FR-013). The database holds the same limit. */
export const FOLLOW_LIMIT = 10;
/** Away this long, the next look at the feed counts as opening it again (FR-003). */
export const AWAY_MS = 30 * 60_000;

/** What came of a follow, unfollow or reorder. Anything but `ok` was put back on screen. */
export type FollowResult = 'ok' | 'full' | 'failed';

export interface TopicBarData {
  /** The automatic groups, as worked out when the feed was last opened. Null until then. */
  picks: readonly BarPick[] | null;
  /** The topics the reader follows, in their order. Null until loaded. */
  followed: readonly string[] | null;
  /** False once the reader has been away long enough: the next look at the feed asks again. */
  opened: boolean;
  /** The groups are being worked out now. */
  opening: boolean;
  /** How many times the feed was opened. Its sections are worked out again each time (spec 137). */
  openings: number;
  /** The automatic groups could not be loaded, and there are none from before. */
  failed: boolean;
}

/**
 * The topic bar's topics for one reader (spec 121). It outlives the feed screen, so going to
 * another screen and back changes nothing.
 */
export class TopicBarStore {
  private data: TopicBarData = {
    picks: null,
    followed: null,
    opened: false,
    opening: false,
    openings: 0,
    failed: false,
  };
  private readonly listeners = new Set<() => void>();
  /** Follows are saved one after another, so the order on the server is the order of the taps. */
  private saving: Promise<unknown> = Promise.resolve();
  /** Grows with each change, so an older answer from the server never undoes one. */
  private changes = 0;
  private hiddenAt: number | null = null;

  constructor(private readonly api: TopicsApi) {
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  dispose() {
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly snapshot = () => this.data;

  private set(change: Partial<TopicBarData>) {
    this.data = { ...this.data, ...change };
    for (const listener of this.listeners) listener();
  }

  private readonly onVisibility = () => {
    if (document.visibilityState === 'hidden') {
      this.hiddenAt = Date.now();
      return;
    }
    if (this.hiddenAt !== null && Date.now() - this.hiddenAt >= AWAY_MS) this.expire();
    this.hiddenAt = null;
  };

  /** The next look at the feed works the automatic groups out again. */
  expire() {
    this.set({ opened: false });
  }

  /**
   * The feed is on screen: works out the automatic groups, unless that was done since it was
   * opened. While there are none it asks again, without counting that as an opening.
   */
  async open() {
    const { opened, openings } = this.data;
    if (opened && this.data.picks?.length !== 0) return;
    const before = this.data.picks ?? [];
    this.set({ opened: true, opening: true });
    const [picks] = await Promise.all([this.api.openBar().catch(() => null), this.loadFollowed()]);
    this.set({
      picks: picks ?? before,
      opening: false,
      failed: picks === null && before.length === 0,
      openings: opened ? this.data.openings : openings + 1,
    });
  }

  /** Reads what the reader follows. A failure keeps what was on screen. */
  async loadFollowed() {
    const { changes } = this;
    await this.saving;
    const followed = await this.api.followed().catch(() => this.data.followed ?? []);
    if (changes === this.changes) this.set({ followed });
  }

  /** Shows `next` at once and saves it; when that fails, `restore` puts the change back. */
  private async change(
    next: readonly string[],
    save: () => Promise<void>,
    restore: (now: readonly string[]) => readonly string[],
  ): Promise<FollowResult> {
    this.changes += 1;
    this.set({ followed: next });
    const saved = this.saving.then(save);
    this.saving = saved.catch(() => undefined);
    try {
      await saved;
      return 'ok';
    } catch (error) {
      this.set({ followed: restore(this.data.followed as readonly string[]) });
      return error instanceof TooManyTopics ? 'full' : 'failed';
    }
  }

  async follow(topic: string): Promise<FollowResult> {
    const followed = this.data.followed ?? [];
    if (followed.includes(topic)) return 'ok';
    if (followed.length >= FOLLOW_LIMIT) return 'full';
    return this.change(
      [...followed, topic],
      () => this.api.follow(topic),
      (now) => now.filter((t) => t !== topic),
    );
  }

  async unfollow(topic: string): Promise<FollowResult> {
    const followed = this.data.followed ?? [];
    const at = followed.indexOf(topic);
    return this.change(
      followed.filter((t) => t !== topic),
      () => this.api.unfollow(topic),
      (now) => [...now.slice(0, at), topic, ...now.slice(at)],
    );
  }

  /** Puts the followed topics in a new order. */
  async reorder(topics: readonly string[]): Promise<FollowResult> {
    const followed = this.data.followed ?? [];
    return this.change(
      topics,
      () => this.api.orderFollowed(topics),
      (now) => [
        ...followed.filter((t) => now.includes(t)),
        ...now.filter((t) => !followed.includes(t)),
      ],
    );
  }
}

const stores = new WeakMap<TopicsApi, { who: string | null; store: TopicBarStore }>();

/** The one store of this reader, for as long as the app runs. Another reader gets a new one. */
export function topicBarStore(api: TopicsApi, who: string | null): TopicBarStore {
  const have = stores.get(api);
  if (have?.who === who) return have.store;
  have?.store.dispose();
  const store = new TopicBarStore(api);
  stores.set(api, { who, store });
  return store;
}

export const useTopicBarData = (store: TopicBarStore): TopicBarData =>
  useSyncExternalStore(store.subscribe, store.snapshot);
