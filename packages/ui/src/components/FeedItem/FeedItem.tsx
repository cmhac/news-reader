import type { KeyboardEvent, MouseEvent } from 'react';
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
  if (kind === 'newsletter') return { source };
  if (kind === 'bluesky') return { source: handle ? `Bluesky · ${handle}` : 'Bluesky' };
  return { source, suffix: readMinutes ? `· ${readMinutes} min` : undefined };
}

export function FeedItem({ onOpen, onMenu, dir, ...item }: FeedItemProps) {
  const { kind, read, time, headline, dek, image, link, logo } = item;
  const lead = kind === 'article' && item.variant === 'lead';
  const thumb = kind === 'article' && !lead && image;
  const label = labelFor(item);
  return (
    <article
      className={`nr-feed-item${lead ? ' nr-feed-item--lead' : ''}`}
      data-kind={kind}
      data-read={read}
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
          <span className="nr-feed-item__time">{time}</span>
          {/* Spec 049: no visible "Letter" label; screen readers still hear the kind. */}
          {kind === 'newsletter' ? <span className="nr-sr-only">Newsletter</span> : null}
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
    </article>
  );
}
