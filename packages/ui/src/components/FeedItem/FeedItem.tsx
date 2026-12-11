import type { KeyboardEvent, MouseEvent } from 'react';
import { EyeOffIcon, MoreIcon } from '../icons';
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
  /** Articles only: a large lead card or a compact row with a thumbnail. */
  variant?: 'lead' | 'compact';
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

function labelFor({ kind, source, handle, readMinutes }: FeedItemModel) {
  if (kind === 'newsletter') return { source: `Letter · ${source}` };
  if (kind === 'bluesky') return { source: handle ? `Bluesky · ${handle}` : 'Bluesky' };
  return { source, suffix: readMinutes ? `· ${readMinutes} min` : undefined };
}

export function FeedItem({ onOpen, onMenu, dir, menuLabel, ...item }: FeedItemProps) {
  const { kind, time, headline, dek, image, link, logo, hidden = false } = item;
  // A hidden item never counts as unread, so it is drawn read: no type colour, gray pictures.
  const read = item.read || hidden;
  const menuButton = Boolean(menuLabel && onMenu);
  const lead = kind === 'article' && item.variant === 'lead';
  const thumb = kind === 'article' && !lead && image;
  const label = labelFor(item);
  return (
    <article
      className={`nr-feed-item${lead ? ' nr-feed-item--lead' : ''}${menuButton ? ' nr-feed-item--menu' : ''}`}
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
        <span className="nr-feed-item__body">
          {read ? null : <span className="nr-sr-only">Unread</span>}
          {hidden ? (
            <span className="nr-feed-item__meta">
              <span className="nr-feed-item__time">{time}</span>
              <span className="nr-feed-item__hidden-tag">
                <EyeOffIcon />
                Hidden
              </span>
            </span>
          ) : (
            <span className="nr-feed-item__time">{time}</span>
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
            </span>
          ) : (
            <SourceLabel {...label} />
          )}
          <span className="nr-feed-item__row">
            <span className="nr-feed-item__headline" dir={dir}>
              {headline}
            </span>
            {thumb ? <Picture image={image} className="nr-feed-item__thumb" /> : null}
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
      {menuButton ? (
        <button
          type="button"
          className="nr-feed-item__more"
          aria-label={menuLabel}
          aria-haspopup="dialog"
          onClick={onMenu}
        >
          <MoreIcon />
        </button>
      ) : null}
    </article>
  );
}
