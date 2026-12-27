import { ChevronLeft } from '@news-reader/ui';

/** The one back arrow every detail page uses, named by where it goes (spec 122 FR-010). */
export function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="nr-feed__back" aria-label={label} onClick={onClick}>
      <ChevronLeft />
    </button>
  );
}
