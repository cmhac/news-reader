import { useId } from 'react';
import './TextSizeSlider.css';

export interface TextSizeSliderProps {
  /** The chosen step, 0 to steps.length - 1. */
  value: number;
  /** The step names, smallest first; the current one is shown and read out. */
  steps: readonly string[];
  onChange: (index: number) => void;
  label?: string;
}

/**
 * A slider with a few steps for the text size (spec 097): a real range input, so arrows, touch and
 * screen readers work, with a small A and a big A at its ends and a mark at each step.
 */
export function TextSizeSlider({
  value,
  steps,
  onChange,
  label = 'Text size',
}: TextSizeSliderProps) {
  const id = useId();
  const last = steps.length - 1;
  return (
    <div className="nr-text-size">
      <div className="nr-text-size__head">
        <label htmlFor={id} className="nr-text-size__label">
          {label}
        </label>
        <span aria-hidden="true" className="nr-text-size__value">
          {steps[value]}
        </span>
      </div>
      <div className="nr-text-size__row">
        <span aria-hidden="true" className="nr-text-size__a nr-text-size__a--small">
          A
        </span>
        <span className="nr-text-size__track">
          <span aria-hidden="true" className="nr-text-size__ticks">
            {steps.map((name) => (
              <span key={name} className="nr-text-size__tick" />
            ))}
          </span>
          <input
            id={id}
            type="range"
            className="nr-text-size__input"
            min={0}
            max={last}
            step={1}
            value={value}
            aria-valuetext={steps[value]}
            onChange={(event) => onChange(Number(event.target.value))}
          />
        </span>
        <span aria-hidden="true" className="nr-text-size__a nr-text-size__a--big">
          A
        </span>
      </div>
    </div>
  );
}
