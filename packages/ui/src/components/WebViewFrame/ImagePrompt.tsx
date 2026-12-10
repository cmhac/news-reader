import { Button } from '../Button/Button';
import './WebViewFrame.css';

/** "notice" says images are hidden without offering to load them (before the per-sender choice exists). */
export type ImagePromptState = 'hidden' | 'prompting' | 'loaded' | 'notice';

export interface ImagePromptProps {
  state: ImagePromptState;
  onLoadImages?: () => void;
  onAlwaysForSender?: () => void;
}

/** Remote images and trackers stay off until the reader approves, as in ordinary email. */
export function ImagePrompt({ state, onLoadImages, onAlwaysForSender }: ImagePromptProps) {
  if (state === 'notice') {
    return (
      <div role="note" className="nr-image-prompt nr-image-prompt--notice">
        Remote images and trackers are hidden.
      </div>
    );
  }
  if (state !== 'prompting') return null;
  return (
    <div role="region" aria-label="Remote images hidden" className="nr-image-prompt">
      <span>Remote images and trackers are hidden until you load them.</span>
      <div className="nr-image-prompt__actions">
        <Button onClick={onLoadImages}>Load images</Button>
        <Button onClick={onAlwaysForSender}>Always for this sender</Button>
      </div>
    </div>
  );
}
