import { CheckIcon, PlusIcon } from '@news-reader/ui';
import './follow.css';

/**
 * Follow beside a topic or outlet name (spec 122 FR-009): a small square button with a plus, or a
 * check once followed. The visible box is small; the tap area is a full target.
 */
export function SmallFollow({
  following,
  label,
  pressed,
  disabled,
  onClick,
}: {
  following: boolean;
  /** The accessible name, which names what is followed. */
  label: string;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`nr-smallfollow${following ? ' nr-smallfollow--on' : ''}`}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
    >
      <span className="nr-smallfollow__box">
        {following ? <CheckIcon /> : <PlusIcon />}
        {following ? 'Following' : 'Follow'}
      </span>
    </button>
  );
}
