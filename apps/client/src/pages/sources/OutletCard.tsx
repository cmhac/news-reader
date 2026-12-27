import type { FeedEntry } from '@news-reader/contracts';
import { SourceLogo } from '@news-reader/ui';
import type { Outlet } from '../../data/catalogueApi';
import { timeLabel } from '../../feed/model';

/** An outlet's newest stories on Discover: still loading, loaded, or failed to load. */
export type Stories = FeedEntry[] | 'loading' | 'error';

export interface OutletCardProps {
  outlet: Outlet;
  logo?: string | null;
  stories: Stories;
  following: boolean;
  busy: boolean;
  now: Date;
  onToggle: () => void;
  onPreview: () => void;
  onOpenStory: (url: string) => void;
}

/** How a screen reader names an outlet's Follow button. */
export const followLabel = (name: string, following: boolean) =>
  following ? `Following ${name}. Tap to stop following` : `Follow ${name}`;

/** The Follow or Following button an outlet card and the preview share (spec 084 contracts/ui.md). */
export function FollowButton({
  name,
  following,
  busy,
  onToggle,
}: {
  name: string;
  following: boolean;
  busy: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className={`nr-follow${following ? ' nr-follow--on' : ''}`}
      aria-pressed={following}
      aria-label={followLabel(name, following)}
      disabled={busy}
      onClick={onToggle}
    >
      <span aria-hidden="true">{following ? '✓' : '+'}</span>
      {following ? 'Following' : 'Follow'}
    </button>
  );
}

/** One outlet on Discover: who it is, its two newest headlines and a Follow button (spec 084). */
export function OutletCard(props: OutletCardProps) {
  const { outlet, logo, stories, following, busy, now } = props;
  let list;
  if (stories === 'loading') list = <p className="nr-card__note">Loading recent stories…</p>;
  else if (stories === 'error')
    list = <p className="nr-card__note">Couldn’t load recent stories</p>;
  else if (stories.length === 0) list = <p className="nr-card__note">No recent stories yet</p>;
  else
    list = (
      <ul className="nr-card__stories">
        {stories.slice(0, 2).map((entry) => (
          <li key={entry.id}>
            <button
              type="button"
              className="nr-card__story"
              onClick={() => props.onOpenStory(entry.item.url)}
            >
              <span className="nr-card__time">{timeLabel(new Date(entry.feed_time), now)}</span>
              <span className="nr-card__headline">{entry.item.title}</span>
            </button>
          </li>
        ))}
      </ul>
    );
  return (
    <li className="nr-card" aria-labelledby={`nr-card-${outlet.id}`}>
      <div className="nr-card__head">
        <SourceLogo name={outlet.name} kind="news" src={logo} size="row" />
        <span className="nr-card__who">
          <span className="nr-card__name" id={`nr-card-${outlet.id}`}>
            {outlet.name}
          </span>
          <span className="nr-card__domain">{outlet.domain}</span>
        </span>
        <FollowButton
          name={outlet.name}
          following={following}
          busy={busy}
          onToggle={props.onToggle}
        />
      </div>
      {list}
      <button type="button" className="nr-card__more" onClick={props.onPreview}>
        Recent stories
        <span className="nr-sr-only"> from {outlet.name}</span>
      </button>
    </li>
  );
}
