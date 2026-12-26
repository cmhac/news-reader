import { Button } from '@news-reader/ui';

/** Follow, or Following once the reader does; then a tap unfollows (spec 121). */
export function FollowButton({
  name,
  following,
  onToggle,
}: {
  name: string;
  following: boolean;
  onToggle: () => void;
}) {
  return (
    <Button
      variant={following ? 'primary' : 'secondary'}
      className="nr-topicfollow"
      onClick={onToggle}
    >
      {following ? 'Following' : 'Follow'} <span className="nr-sr-only">{name}</span>
    </Button>
  );
}
