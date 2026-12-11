import { Check } from '../icons';
import { SourceLogo, type SourceLogoKind } from '../SourceLogo/SourceLogo';
import './SourceRow.css';

export interface SourceRowProps {
  name: string;
  /** "Outlet", "Newsletter" or "Posts". */
  kindLabel: string;
  checked: boolean;
  newCount: number;
  onToggle: () => void;
  /** The source's item type: shows its logo and colours a new count (spec 038). */
  kind?: SourceLogoKind;
  /** An outlet's Bluesky profile picture; initials when absent. */
  logo?: string | null;
}

export function SourceRow({
  name,
  kindLabel,
  checked,
  newCount,
  onToggle,
  kind,
  logo,
}: SourceRowProps) {
  const count =
    newCount === 0 ? ' nr-source-row__count--none' : kind ? ` nr-source-row__count--${kind}` : '';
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
      {kind ? <SourceLogo name={name} kind={kind} src={logo} size="row" /> : null}
      <span className="nr-source-row__text">
        <span className="nr-source-row__name">{name}</span>
        <span className="nr-source-row__kind">{kindLabel}</span>
      </span>
      <span className={`nr-source-row__count${count}`}>{newCount} new</span>
    </button>
  );
}
