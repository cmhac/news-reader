import type { FeedEntry } from '@news-reader/contracts';
import { PlusIcon, SourceLogo } from '@news-reader/ui';

/** The picture an entry gives a collection: a news image or a newsletter's first featured one. */
export function coverImage(entry: FeedEntry): string | null {
  if (entry.source_kind === 'newsletter')
    return entry.featured_images?.find((p) => p.url)?.url ?? null;
  const url = (entry.item as { image_url?: unknown }).image_url;
  return typeof url === 'string' && url ? url : null;
}

/** One entry's picture, or its source's logo when it has none. */
function Picture({ entry }: { entry: FeedEntry }) {
  const src = coverImage(entry);
  if (src) return <img src={src} alt="" loading="lazy" decoding="async" />;
  return (
    <SourceLogo
      name={entry.source_name}
      kind={entry.source_kind === 'outlet' ? 'news' : entry.source_kind}
      src={entry.source_kind === 'outlet' ? (entry.source_avatar_url ?? null) : null}
      size="row"
    />
  );
}

export interface CollectionCoverProps {
  /** Newest first: one for a named collection, up to four for All, none when empty. */
  entries: readonly FeedEntry[];
  /** `grid` is All's 2×2; `thumb` is the picker's small square; `new` is the dashed plus. */
  variant?: 'row' | 'grid' | 'thumb' | 'new';
}

/** A collection's square picture on the Saved list and in the picker (spec 110). */
export function CollectionCover({ entries, variant = 'row' }: CollectionCoverProps) {
  if (variant === 'new')
    return (
      <span className="nr-cover nr-cover--new" aria-hidden="true">
        <PlusIcon />
      </span>
    );
  if (variant === 'grid')
    return (
      <span className="nr-cover nr-cover--grid" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => {
          const entry = entries[i];
          return <span key={i}>{entry ? <Picture entry={entry} /> : null}</span>;
        })}
      </span>
    );
  const first = entries[0];
  return (
    <span className={`nr-cover${variant === 'thumb' ? ' nr-cover--thumb' : ''}`} aria-hidden="true">
      {first ? <Picture entry={first} /> : null}
    </span>
  );
}
