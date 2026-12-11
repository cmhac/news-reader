import { useState } from 'react';
import { FeedIcon, MailIcon } from '../icons';
import './SourceLogo.css';

export type SourceLogoKind = 'news' | 'newsletter' | 'bluesky';

export interface SourceLogoProps {
  /** The source's name; its initials stand in when there is no picture. */
  name: string;
  kind: SourceLogoKind;
  /** The outlet's Bluesky profile picture. Newsletters have none. */
  src?: string | null;
  /** feed 1.25rem, row 1.75rem (Sources), list 1.5rem (feed filter). */
  size: 'feed' | 'row' | 'list';
  /** Read items show their logo in gray. */
  read?: boolean;
}

const WORD_CHAR = /[\p{L}\p{N}]/u;
const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });

const firstLetter = (word: string): string | undefined => {
  for (const { segment } of segmenter.segment(word)) if (WORD_CHAR.test(segment)) return segment;
  return undefined;
};

/** Up to two initials: the first letter or digit of the first two words that have one (research R6). */
export const initials = (name: string): string =>
  name
    .normalize('NFC')
    .split(/\s+/)
    .map(firstLetter)
    .filter((c): c is string => c !== undefined)
    .slice(0, 2)
    .join('')
    .toLocaleUpperCase('en');

/** Picture addresses that failed to load this session: never tried again (research R7). */
const failed = new Set<string>();

export function SourceLogo({ name, kind, src, size, read = false }: SourceLogoProps) {
  const [, setFailures] = useState(0);
  const picture = src && !failed.has(src) ? src : undefined;
  const letters = initials(name);
  return (
    <span
      className={`nr-logo nr-logo--${size}`}
      data-kind={kind}
      data-read={read}
      aria-hidden="true"
    >
      {picture ? (
        <img
          className="nr-logo__img"
          src={picture}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => {
            failed.add(picture);
            setFailures((n) => n + 1);
          }}
        />
      ) : letters ? (
        <span className="nr-logo__initials">{letters}</span>
      ) : kind === 'newsletter' ? (
        <MailIcon />
      ) : (
        <FeedIcon />
      )}
    </span>
  );
}
