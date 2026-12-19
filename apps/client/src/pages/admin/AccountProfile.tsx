import { Button } from '@news-reader/ui';
import { useEffect, useRef } from 'react';
import type { AccountProfile as Profile, AccountResult } from '../../data/bluesky';
import { openLink } from '../../native/openLink';
import { when } from '../sources/when';
import { Avatar, count } from './AccountResults';
import { Verification } from './Verification';

const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const month = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

/**
 * An account's whole profile inside Admin (spec 106 FR-006 to FR-009): banner, picture, counts,
 * join date, bio, every verifier and its newest posts, with Choose this account, Open on
 * Bluesky and Back to results. `profile` is null while it loads; `problem` says why it failed.
 */
export function AccountProfile({
  account,
  profile,
  problem,
  listedUnder,
  onBack,
  onChoose,
}: {
  account: AccountResult;
  profile: Profile | null;
  problem: string | null;
  listedUnder: string | undefined;
  onBack: () => void;
  onChoose: () => void;
}) {
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => back.current?.focus(), []);
  const now = new Date();
  const shown = profile ?? account;
  const name = shown.displayName ?? shown.handle;

  return (
    <div className="nr-admin-profile">
      <button type="button" className="nr-back nr-admin-profile__back" ref={back} onClick={onBack}>
        ‹ Back to results
      </button>
      {problem ? (
        <p role="alert" className="nr-message">
          {problem}
        </p>
      ) : profile === null ? (
        <p className="nr-text" role="status">
          Loading the profile…
        </p>
      ) : (
        <section aria-labelledby="nr-profile-name">
          <Avatar src={profile.banner} className="nr-admin-profile__banner" />
          <div className="nr-admin-profile__head">
            <Avatar src={profile.avatar} className="nr-admin-profile__avatar" />
          </div>
          <h3 className="nr-admin-profile__name" id="nr-profile-name">
            {name}
          </h3>
          <span className="nr-admin-row__meta">@{profile.handle}</span>
          <Verification verification={profile.verification} listedUnder={listedUnder} />
          <p className="nr-admin-profile__counts">
            {profile.followers === null ? null : (
              <span>
                <b>{count(profile.followers)}</b> followers
              </span>
            )}
            {profile.following === null ? null : (
              <span>
                <b>{count(profile.following)}</b> following
              </span>
            )}
            {profile.posts === null ? null : (
              <span>
                <b>{count(profile.posts)}</b> posts
              </span>
            )}
            {profile.joinedAt ? <span>Joined {month(profile.joinedAt)}</span> : null}
          </p>
          {profile.bio ? <p className="nr-text nr-admin-profile__bio">{profile.bio}</p> : null}
          <div className="nr-actions">
            <Button variant="primary" onClick={onChoose}>
              Choose this account
            </Button>
            <Button onClick={() => void openLink(`https://bsky.app/profile/${profile.handle}`)}>
              Open on Bluesky <span aria-hidden="true">↗</span>
            </Button>
          </div>

          <section aria-labelledby="nr-profile-verification">
            <h4 className="nr-label nr-admin__rule" id="nr-profile-verification">
              Verification
            </h4>
            {profile.verification.by.length === 0 && !profile.verification.trusted ? (
              <p className="nr-text">Bluesky shows no verification for this account.</p>
            ) : (
              <ul className="nr-admin-profile__list">
                {profile.verification.by.map((b, i) => (
                  <li key={`${b.name}-${i}`}>
                    <b>{b.name}</b>
                    <span className="nr-admin-row__meta">
                      {b.at ? ` · granted ${day(b.at)}` : null}
                      {b.valid ? ' · valid' : ' · Bluesky marks it no longer valid'}
                    </span>
                  </li>
                ))}
                {profile.verification.trusted ? (
                  <li>
                    <b>Trusted verifier</b>
                    <span className="nr-admin-row__meta">
                      {' '}
                      · Bluesky lets this account verify others
                    </span>
                  </li>
                ) : null}
              </ul>
            )}
          </section>

          <section aria-labelledby="nr-profile-posts">
            <h4 className="nr-label nr-admin__rule" id="nr-profile-posts">
              Recent posts
            </h4>
            {profile.recent === null ? (
              <p className="nr-text">Bluesky did not show its recent posts.</p>
            ) : profile.recent.length === 0 ? (
              <p className="nr-text">No posts yet.</p>
            ) : (
              <ul className="nr-admin-profile__posts">
                {profile.recent.map((post, i) => (
                  <li key={`${post.at}-${i}`} className="nr-admin-post">
                    {post.repost ? <span className="nr-admin-row__meta">Reposted</span> : null}
                    {post.text ? <span className="nr-admin-post__text">{post.text}</span> : null}
                    {post.card ? (
                      <span className="nr-admin-post__card">
                        <span className="nr-admin-post__title">{post.card.title}</span>
                        <span className="nr-admin-row__meta">{post.card.host}</span>
                      </span>
                    ) : null}
                    <span className="nr-admin-row__meta">
                      {post.at ? `${when(post.at, now)} · ` : null}
                      {count(post.likes)} likes · {count(post.reposts)} reposts
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </section>
      )}
    </div>
  );
}
