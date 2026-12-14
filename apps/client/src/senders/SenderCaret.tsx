/**
 * The caret at the left of a sender row (spec 052, shared with approved rows in spec 055):
 * points right when closed and down when open, and opens the panel it controls.
 */
export function SenderCaret({
  open,
  controls,
  label,
  onClick,
}: {
  open: boolean;
  controls: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="nr-previews__caret"
      aria-expanded={open}
      aria-controls={controls}
      aria-label={label}
      onClick={onClick}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16">
        <path d={open ? 'M6 9l6 6 6-6' : 'M9 6l6 6-6 6'} />
      </svg>
    </button>
  );
}
