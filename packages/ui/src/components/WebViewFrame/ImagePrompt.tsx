import { Button } from '../Button/Button';
import './WebViewFrame.css';

/**
 * hidden: nothing to show. notice: images hidden, no choice offered (spec 023).
 * prompting: hidden, with Load images and Always for this sender. loaded: shown this time,
 * Always still offered. always: the sender's images always load, with Stop.
 */
export type ImagePromptState = 'hidden' | 'prompting' | 'loaded' | 'always' | 'notice';

export interface ImagePromptProps {
  state: ImagePromptState;
  /** The sender's name, for the "always" line. */
  sender?: string;
  onLoadImages?: () => void;
  onAlwaysForSender?: () => void;
  onStop?: () => void;
}

/** Remote images and trackers stay off until the reader approves, as in ordinary email. */
export function ImagePrompt({
  state,
  sender = 'this sender',
  onLoadImages,
  onAlwaysForSender,
  onStop,
}: ImagePromptProps) {
  if (state === 'notice') {
    return (
      <div role="note" className="nr-image-prompt nr-image-prompt--notice">
        Remote images and trackers are hidden.
      </div>
    );
  }
  if (state === 'loaded') {
    return (
      <div role="status" className="nr-image-prompt nr-image-prompt--line">
        <span className="nr-image-prompt__text">Images loaded for this newsletter.</span>
        {onAlwaysForSender ? (
          <Button onClick={onAlwaysForSender}>Always for this sender</Button>
        ) : null}
      </div>
    );
  }
  if (state === 'always') {
    return (
      <div role="status" className="nr-image-prompt nr-image-prompt--line">
        <span className="nr-image-prompt__text">Images always load from {sender}.</span>
        <Button onClick={onStop} aria-label={`Stop loading images from ${sender}`}>
          Stop
        </Button>
      </div>
    );
  }
  if (state !== 'prompting') return null;
  return (
    <div role="region" aria-label="Remote images hidden" className="nr-image-prompt">
      <span>Remote images and trackers are hidden until you load them.</span>
      <div className="nr-image-prompt__actions">
        <Button onClick={onLoadImages}>Load images</Button>
        {onAlwaysForSender ? (
          <Button onClick={onAlwaysForSender}>Always for this sender</Button>
        ) : null}
      </div>
    </div>
  );
}
