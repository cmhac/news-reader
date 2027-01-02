import { Button } from '@news-reader/ui';
import type { ReactNode } from 'react';

export interface PageBarProps {
  /** The bar's name: "Feed pages" or "Newsletter pages" (both can show at once on a wide screen). */
  label: string;
  /** "Newer" in the feed, "Previous" in a newsletter. */
  prev: string;
  /** "Older" in the feed, "Next" or "Back to feed" in a newsletter. */
  next: string;
  /** "Page 2", or "Page 2 of 7"; announced when it changes. */
  page: string;
  prevDisabled?: boolean;
  nextDisabled?: boolean;
  onPrev: () => void;
  onNext: () => void;
  /** Shown between the buttons in place of the page, which screen readers still hear (spec 148). */
  children?: ReactNode;
}

/** The E-reader page bar under the feed or a newsletter (spec 087, contracts/ui.md). */
export function PageBar({
  label,
  prev,
  next,
  page,
  prevDisabled,
  nextDisabled,
  onPrev,
  onNext,
  children,
}: PageBarProps) {
  return (
    <nav className="nr-pagebar" aria-label={label}>
      <Button onClick={onPrev} disabled={prevDisabled}>
        {prev}
      </Button>
      {children}
      <span className={children ? 'nr-sr-only' : 'nr-pagebar__page'} aria-live="polite">
        {page}
      </span>
      <Button onClick={onNext} disabled={nextDisabled}>
        {next}
      </Button>
    </nav>
  );
}
