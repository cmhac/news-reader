import type { ReactNode } from 'react';
import './RadioRow.css';

export interface RadioRowProps {
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
  title: string;
  description?: ReactNode;
}

/** One choice in a radio group: a real radio input, its title and a line of description. */
export function RadioRow({ name, value, checked, onChange, title, description }: RadioRowProps) {
  return (
    <label className={`nr-radio-row${checked ? ' nr-radio-row--on' : ''}`}>
      <input
        type="radio"
        className="nr-radio-row__input"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onChange(value)}
      />
      <span className="nr-radio-row__text">
        <span className="nr-radio-row__title">{title}</span>
        {description ? <span className="nr-radio-row__description">{description}</span> : null}
      </span>
    </label>
  );
}
