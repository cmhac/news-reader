import { Button } from '@news-reader/ui';
import type { AccountResult } from '../../data/bluesky';
import { Verification } from './Verification';

export const count = (n: number) => n.toLocaleString('en-US');

/** An account's picture, or an empty circle when it has none. */
export function Avatar({ src, className }: { src: string | null; className: string }) {
  return src ? (
    <img className={className} src={src} alt="" />
  ) : (
    <span className={className} aria-hidden="true" />
  );
}

/**
 * Bluesky's answer to a name search, in its own order (spec 106 FR-002, FR-003): each account
 * with its picture, name, handle, followers, verification and bio, and buttons to open its
 * profile or choose it.
 */
export function AccountResults({
  query,
  accounts,
  more,
  loadingMore,
  listedUnder,
  onProfile,
  onChoose,
  onMore,
}: {
  query: string;
  accounts: AccountResult[];
  more: boolean;
  loadingMore: boolean;
  listedUnder: (did: string) => string | undefined;
  onProfile: (account: AccountResult) => void;
  onChoose: (account: AccountResult) => void;
  onMore: () => void;
}) {
  return (
    <section className="nr-admin-results" aria-labelledby="nr-add-results">
      <h3 className="nr-label nr-admin__rule" id="nr-add-results">
        Bluesky accounts · {accounts.length}
      </h3>
      {accounts.length === 0 ? (
        <p className="nr-text">
          No Bluesky accounts matched “{query}”. Try a shorter name, or the outlet’s web domain.
        </p>
      ) : (
        <ul className="nr-admin-results__list">
          {accounts.map((account) => (
            <li key={account.did} className="nr-admin-result">
              <Avatar src={account.avatar} className="nr-admin-result__avatar" />
              <span className="nr-admin-result__text">
                <span className="nr-admin-row__name">{account.displayName ?? account.handle}</span>
                <span className="nr-admin-row__meta">
                  @{account.handle}
                  {account.followers === null ? null : ` · ${count(account.followers)} followers`}
                </span>
                <Verification
                  verification={account.verification}
                  listedUnder={listedUnder(account.did)}
                />
                {account.bio ? <span className="nr-admin-result__bio">{account.bio}</span> : null}
              </span>
              <span className="nr-admin-result__actions">
                <Button
                  aria-label={`Profile for @${account.handle}`}
                  onClick={() => onProfile(account)}
                >
                  Profile
                </Button>
                <Button aria-label={`Choose @${account.handle}`} onClick={() => onChoose(account)}>
                  Choose
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {more ? (
        <div className="nr-actions nr-admin__more">
          <Button disabled={loadingMore} onClick={onMore}>
            {loadingMore ? 'Loading…' : 'Show more'}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
