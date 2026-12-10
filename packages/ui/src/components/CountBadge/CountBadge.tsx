import './CountBadge.css';

/** The text a count badge shows: the number, "99+" above 99, or nothing at zero. */
export function badgeText(count: number): string | null {
  if (count <= 0) return null;
  return count > 99 ? '99+' : String(count);
}

export interface CountBadgeProps {
  count: number;
}

/** A small square count (accent ground). The control around it carries the count in its name. */
export function CountBadge({ count }: CountBadgeProps) {
  const text = badgeText(count);
  if (text === null) return null;
  return (
    <span className="nr-count-badge" aria-hidden="true">
      {text}
    </span>
  );
}
