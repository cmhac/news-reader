import { useState, type KeyboardEvent, type MouseEvent, type SyntheticEvent } from 'react';
import { EyeOffIcon, MoreIcon, StackIcon } from '../icons';
import { SourceLabel } from '../SourceLabel/SourceLabel';
import { SourceLogo, type SourceLogoKind } from '../SourceLogo/SourceLogo';
import '../shared.css';
import './FeedItem.css';

export type FeedItemKind = 'article' | 'newsletter' | 'bluesky';

export interface FeedItemModel {
  kind: FeedItemKind;
  read: boolean;
  /** Already formatted for display, such as "2:41p". */
  time: string;
  source: string;
  /** Bluesky only, such as "@name.bsky.social". */
  handle?: string;
  /** Articles only. */
  readMinutes?: number;
  headline: string;
  dek?: string;
  /** Articles only. With no src the picture area is drawn as a placeholder. */
  image?: { src?: string; alt: string };
  /** Newsletters only (spec 044): the featured picture, or a collage of up to 3 tied pictures. */
  images?: { src: string; alt: string }[];
  /**
   * Articles and newsletters with a picture: a large lead card or a compact row with a thumbnail.
   * `row` is an article on a trend card (spec 141): the time beside the outlet, a smaller headline.
   */
  variant?: 'lead' | 'compact' | 'row';
  /** Bluesky only: the link card under the post. */
  link?: { host: string; title: string };
  /** The source's logo (spec 038): an outlet's Bluesky picture, else the name's initials. */
  logo?: { name: string; src?: string | null };
  /** The reader hid this item; shown only while "Show hidden items" is on (spec 043). Drawn without type colour. */
  hidden?: boolean;
}

const LOGO_KIND: Record<FeedItemKind, SourceLogoKind> = {
  article: 'news',
  newsletter: 'newsletter',
  bluesky: 'bluesky',
};

export interface FeedItemProps extends FeedItemModel {
  onOpen: () => void;
  /** Item actions without opening: right click, long press (contextmenu), the menu key or Shift+F10. */
  onMenu?: () => void;
  /** Text direction of the headline, for right-to-left languages. */
  dir?: 'ltr' | 'rtl';
  /** With `onMenu`, adds a separate ⋯ button with this name, such as "More actions for …" (spec 043, wide layouts). */
  menuLabel?: string;
  /** The item is in the reader's queue (spec 149): a mark beside the time. */
  queued?: boolean;
  /** Leaves that mark out, on the page that holds only queued items. */
  unmarked?: boolean;
  /** With the ⋯ button, adds a button under it that puts the item in the queue or takes it out. */
  onToggleQueue?: () => void;
}

function Picture({
  image,
  className,
}: {
  image: { src?: string; alt: string };
  className: string;
}) {
  return image.src ? (
    <img className={className} src={image.src} alt={image.alt} />
  ) : (
    <span className={className} role="img" aria-label={image.alt} />
  );
}

/** Smaller than this when loaded, a featured picture is dropped (spec 044 FR-004). */
const MIN_WIDTH = 300;
const MIN_HEIGHT = 150;

/**
 * A newsletter's featured picture or collage. A picture that fails or loads too small is dropped;
 * with none left the picture area goes away.
 */
function Featured({
  images,
  className,
}: {
  images: { src: string; alt: string }[];
  className: string;
}) {
  const [gone, setGone] = useState<ReadonlySet<string>>(() => new Set());
  const shown = images.filter((image) => !gone.has(image.src)).slice(0, 3);
  if (!shown.length) return null;
  const drop = (src: string) => setGone((old) => new Set(old).add(src));
  const picture = (image: { src: string; alt: string }, name: string) => (
    <img
      key={image.src}
      className={name}
      src={image.src}
      alt=""
      referrerPolicy="no-referrer"
      loading="lazy"
      decoding="async"
      onError={() => drop(image.src)}
      onLoad={(event: SyntheticEvent<HTMLImageElement>) => {
        const { naturalWidth, naturalHeight } = event.currentTarget;
        if (naturalWidth < MIN_WIDTH || naturalHeight < MIN_HEIGHT) drop(image.src);
      }}
    />
  );
  if (shown.length === 1) return picture(shown[0]!, className);
  return (
    <span className={`${className} nr-feed-item__collage`} data-count={shown.length}>
      {shown.map((image) => picture(image, 'nr-feed-item__cell'))}
    </span>
  );
}

function labelFor({ kind, source, handle, readMinutes }: FeedItemModel) {
  if (kind === 'newsletter') return { source };
  if (kind === 'bluesky') return { source: handle ? `Bluesky · ${handle}` : 'Bluesky' };
  return { source, suffix: readMinutes ? `· ${readMinutes} min` : undefined };
}

export function FeedItem({
  onOpen,
  onMenu,
  dir,
  menuLabel,
  queued = false,
  unmarked = false,
  onToggleQueue,
  ...item
}: FeedItemProps) {
  const { kind, time, headline, dek, image, images, link, logo, hidden = false } = item;
  // A hidden item never counts as unread, so it is drawn read: no type colour, gray pictures.
  const read = item.read || hidden;
  const menuButton = Boolean(menuLabel && onMenu);
  const pictures = kind === 'newsletter' && images?.length ? images : undefined;
  const lead = item.variant === 'lead' && (kind === 'article' || pictures !== undefined);
  const thumb = kind === 'article' && !lead && image;
  const row = item.variant === 'row';
  const label = labelFor(item);
  const when = (
    <span className="nr-feed-item__time">
      {time}
      {queued && !unmarked ? (
        <span className="nr-feed-item__queued">
          <StackIcon filled />
          <span className="nr-sr-only">In queue</span>
        </span>
      ) : null}
    </span>
  );
  const queueLabel = queued ? 'Remove from queue' : 'Add to queue';
  const more = menuButton ? (
    <button
      type="button"
      className="nr-feed-item__more"
      aria-label={menuLabel}
      aria-haspopup="dialog"
      onClick={onMenu}
    >
      <MoreIcon />
    </button>
  ) : null;
  return (
    <article
      className={`nr-feed-item${lead ? ' nr-feed-item--lead' : ''}${row ? ' nr-feed-item--row' : ''}${menuButton ? ' nr-feed-item--menu' : ''}`}
      data-kind={kind}
      data-read={read}
      data-hidden={hidden || undefined}
    >
      <button
        type="button"
        className="nr-feed-item__open"
        onClick={onOpen}
        onContextMenu={
          onMenu
            ? (e: MouseEvent) => {
                e.preventDefault();
                onMenu();
              }
            : undefined
        }
        onKeyDown={
          onMenu
            ? (e: KeyboardEvent) => {
                if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
                  e.preventDefault();
                  onMenu();
                }
              }
            : undefined
        }
      >
        {lead && image ? <Picture image={image} className="nr-feed-item__lead-image" /> : null}
        {lead && pictures ? (
          <Featured images={pictures} className="nr-feed-item__lead-image" />
        ) : null}
        <span className="nr-feed-item__body">
          {/* Spec 049: no visible "Letter" label; screen readers still hear the kind. */}
          {kind === 'newsletter' ? <span className="nr-sr-only">Newsletter</span> : null}
          {read ? null : <span className="nr-sr-only">Unread</span>}
          {hidden ? (
            <span className="nr-feed-item__meta">
              {when}
              <span className="nr-feed-item__hidden-tag">
                <EyeOffIcon />
                Hidden
              </span>
            </span>
          ) : row && logo ? null : (
            when
          )}
          {logo ? (
            <span className="nr-feed-item__from">
              <SourceLogo
                name={logo.name}
                src={logo.src}
                kind={LOGO_KIND[kind]}
                size="feed"
                read={read}
              />
              <SourceLabel {...label} />
              {row && !hidden ? when : null}
            </span>
          ) : (
            <SourceLabel {...label} />
          )}
          <span className="nr-feed-item__row">
            <span className="nr-feed-item__headline" dir={dir}>
              {headline}
            </span>
            {thumb ? <Picture image={image} className="nr-feed-item__thumb" /> : null}
            {pictures && !lead ? (
              <Featured images={pictures} className="nr-feed-item__thumb" />
            ) : null}
          </span>
          {dek ? <span className="nr-feed-item__dek">{dek}</span> : null}
          {link ? (
            <span className="nr-feed-item__link">
              <span className="nr-feed-item__link-host">{link.host}</span>
              <span className="nr-feed-item__link-title">{link.title}</span>
            </span>
          ) : null}
        </span>
      </button>
      {more && onToggleQueue ? (
        <span className="nr-feed-item__actions">
          {more}
          <button
            type="button"
            className="nr-feed-item__more nr-feed-item__queue"
            data-queued={queued || undefined}
            aria-label={`${queueLabel}: ${headline}`}
            onClick={onToggleQueue}
          >
            <StackIcon filled={queued} />
            <span className="nr-feed-item__tip" aria-hidden="true">
              {queueLabel}
            </span>
          </button>
        </span>
      ) : (
        more
      )}
    </article>
  );
}
