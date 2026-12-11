import { useEffect, useId, useRef } from 'react';
import { Button } from '../Button/Button';
import { ImageIcon, ImageOffIcon } from '../icons';
import './LetterFrame.css';

/**
 * hidden: no remote images, no button. notice: hidden, no choice offered (spec 023).
 * prompting: hidden, with Load images and Always for this sender. loaded: shown this time,
 * Always still offered. always: the sender's images always load, with Stop (spec 025).
 */
export type ImagesState = 'hidden' | 'notice' | 'prompting' | 'loaded' | 'always';

export interface ImagesButtonProps {
  state: ImagesState;
  /** The sender's name, for the "always" texts. */
  sender?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLoadImages?: () => void;
  onAlwaysForSender?: () => void;
  onStop?: () => void;
}

/**
 * The images choices of spec 025 behind one button in the newsletter's bar (spec 039, issue #60):
 * a disclosure with a small panel, closed by a choice, Escape, a press outside or the window
 * losing focus (which is all the app sees of a tap into a cross-origin newsletter).
 */
export function ImagesButton(props: ImagesButtonProps) {
  const { state, sender = 'this sender', open, onOpenChange } = props;
  const id = useId();
  const wrap = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    // Opened from elsewhere (a hidden picture in the newsletter): take focus into the menu.
    if (document.activeElement !== button.current) {
      (panel.current?.querySelector('button') ?? panel.current)?.focus();
    }
    const press = (event: PointerEvent) => {
      if (!wrap.current?.contains(event.target as Node)) onOpenChange(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      onOpenChange(false);
      button.current?.focus();
    };
    const blur = () => onOpenChange(false);
    document.addEventListener('pointerdown', press);
    document.addEventListener('keydown', key);
    window.addEventListener('blur', blur);
    return () => {
      document.removeEventListener('pointerdown', press);
      document.removeEventListener('keydown', key);
      window.removeEventListener('blur', blur);
    };
  }, [open, onOpenChange]);

  if (state === 'hidden') return null;
  const hidden = state === 'notice' || state === 'prompting';
  const name = hidden
    ? 'Images hidden'
    : state === 'loaded'
      ? 'Images loaded for this newsletter'
      : `Images always load from ${sender}`;
  const text =
    state === 'notice'
      ? 'Remote images and trackers are hidden.'
      : state === 'prompting'
        ? 'Remote images and trackers are hidden until you load them.'
        : `${name}.`;
  const act = (run?: () => void) => () => {
    onOpenChange(false);
    run?.();
  };

  return (
    <span ref={wrap} className="nr-images">
      <button
        ref={button}
        type="button"
        className="nr-frame__icon nr-images__button"
        aria-label={name}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => onOpenChange(!open)}
      >
        {hidden ? <ImageOffIcon /> : <ImageIcon />}
        {hidden ? <span className="nr-images__dot" aria-hidden="true" /> : null}
      </button>
      {open ? (
        <div
          ref={panel}
          id={id}
          role="group"
          aria-label="Images"
          tabIndex={-1}
          className="nr-images__menu"
        >
          <p className="nr-images__text">{text}</p>
          {state === 'prompting' && props.onLoadImages ? (
            <Button onClick={act(props.onLoadImages)}>Load images</Button>
          ) : null}
          {(state === 'prompting' || state === 'loaded') && props.onAlwaysForSender ? (
            <Button onClick={act(props.onAlwaysForSender)}>Always for this sender</Button>
          ) : null}
          {state === 'always' && props.onStop ? (
            <Button onClick={act(props.onStop)} aria-label={`Stop loading images from ${sender}`}>
              Stop
            </Button>
          ) : null}
        </div>
      ) : null}
    </span>
  );
}
