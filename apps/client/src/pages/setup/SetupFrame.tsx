import { ChevronLeft } from '@news-reader/ui';
import type { ReactNode } from 'react';
import type { OnboardingStep } from '../../data/settingsApi';

/** Setup's steps: welcome, outlets, topics (spec 121), Gmail, review (spec 062), alerts (spec 102). */
export const STEPS = [1, 2, 3, 4, 5, 6] as const;

/** One setup screen: Back, the step marker and Skip on top, the step, then its main button. */
export function SetupFrame({
  step,
  onBack,
  onSkip,
  footer,
  children,
}: {
  step: OnboardingStep;
  onBack: (() => void) | null;
  onSkip: () => void;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="nr-setup">
      <div className="nr-setup__card">
        <header className="nr-setup__top">
          {onBack ? (
            <button type="button" className="nr-setup__back" aria-label="Back" onClick={onBack}>
              <ChevronLeft />
            </button>
          ) : (
            <span className="nr-setup__back" aria-hidden="true" />
          )}
          <p className="nr-setup__marker">
            <span className="nr-sr-only">
              Step {step} of {STEPS.length}
            </span>
            {STEPS.map((n) => (
              <span
                key={n}
                aria-hidden="true"
                className={`nr-setup__dot${n === step ? ' nr-setup__dot--on' : ''}${n < step ? ' nr-setup__dot--done' : ''}`}
              />
            ))}
          </p>
          <button type="button" className="nr-linkbutton nr-setup__skip" onClick={onSkip}>
            Skip
          </button>
        </header>
        <main className="nr-setup__body">{children}</main>
        <footer className="nr-setup__foot">{footer}</footer>
      </div>
    </div>
  );
}
