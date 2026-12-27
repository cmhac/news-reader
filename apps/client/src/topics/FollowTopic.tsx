import { FOLLOW_FULL } from './EditTopicsSheet';
import { SmallFollow } from '../follow/SmallFollow';
import type { TopicBarState } from './useTopicBar';

/** Follow at the top right of the feed heading (specs 121, 122); nothing for a topic nobody can follow. */
export function FollowTopic({
  bar,
  topic,
  notSaved,
  onProblem,
}: {
  bar: TopicBarState;
  topic: string;
  /** What to say when the change could not be saved. */
  notSaved: string;
  onProblem: (problem: string | null) => void;
}) {
  if (!bar.followable(topic)) return null;
  const following = bar.followed.includes(topic);
  const toggle = async () => {
    onProblem(null);
    const result = await (following ? bar.store.unfollow(topic) : bar.store.follow(topic));
    if (result !== 'ok') onProblem(result === 'full' ? FOLLOW_FULL : notSaved);
  };
  return (
    <span className="nr-followtopic">
      <SmallFollow
        following={following}
        label={`${following ? 'Following' : 'Follow'} ${bar.name(topic)}`}
        onClick={() => void toggle()}
      />
    </span>
  );
}
