import { Check } from '../icons';
import './SourceRow.css';

export interface SourceRowProps {
  name: string;
  /** "Outlet", "Newsletter" or "Posts". */
  kindLabel: string;
  checked: boolean;
  newCount: number;
  onToggle: () => void;
}

export function SourceRow({ name, kindLabel, checked, newCount, onToggle }: SourceRowProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      className="nr-source-row"
      onClick={onToggle}
    >
      <span className={`nr-source-row__box${checked ? ' nr-source-row__box--on' : ''}`}>
        {checked ? <Check /> : null}
      </span>
      <span className="nr-source-row__text">
        <span className="nr-source-row__name">{name}</span>
        <span className="nr-source-row__kind">{kindLabel}</span>
      </span>
      <span
        className={`nr-source-row__count${newCount === 0 ? ' nr-source-row__count--none' : ''}`}
      >
        {newCount} new
      </span>
    </button>
  );
}
