import type { KeyboardEvent, Ref } from 'react';
import { ChevronDown, ChevronUp, CloseIcon, SearchIcon } from '../icons';
import './FindBar.css';

export interface FindBarProps {
  query: string;
  onQueryChange: (query: string) => void;
  /** "3 of 11", "No matches", or empty while the box is empty. */
  count: string;
  hasMatches: boolean;
  onNext: () => void;
  onPrevious: () => void;
  onClose: () => void;
  /** So the owner can focus the box and select its text. */
  inputRef?: Ref<HTMLInputElement>;
}

/**
 * The slim find bar under a newsletter's top bar (spec 109): a search box with the match count
 * inside it, previous and next, and close. Enter and Shift+Enter step, Escape closes.
 */
export function FindBar(props: FindBarProps) {
  const { hasMatches } = props;
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      props.onClose();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (!hasMatches) return;
      if (event.shiftKey) props.onPrevious();
      else props.onNext();
    }
  };
  return (
    <div className="nr-find-bar" role="search">
      <label className="nr-find-bar__field">
        <SearchIcon />
        <input
          ref={props.inputRef}
          type="search"
          className="nr-find-bar__input"
          aria-label="Find"
          placeholder="Find"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={props.query}
          onChange={(event) => props.onQueryChange(event.target.value)}
          onKeyDown={onKeyDown}
        />
        <span
          aria-live="polite"
          className={`nr-find-bar__count${hasMatches || !props.count ? '' : ' nr-find-bar__count--none'}`}
        >
          {props.count}
        </span>
      </label>
      <button
        type="button"
        className="nr-frame__icon"
        aria-label="Previous match"
        disabled={!hasMatches}
        onClick={props.onPrevious}
      >
        <ChevronUp />
      </button>
      <button
        type="button"
        className="nr-frame__icon"
        aria-label="Next match"
        disabled={!hasMatches}
        onClick={props.onNext}
      >
        <ChevronDown />
      </button>
      <button
        type="button"
        className="nr-frame__icon"
        aria-label="Close find"
        onClick={props.onClose}
      >
        <CloseIcon />
      </button>
    </div>
  );
}
