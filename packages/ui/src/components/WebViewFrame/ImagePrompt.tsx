import { Button } from '../Button/Button';
import './WebViewFrame.css';

export type ImagePromptState = 'hidden' | 'prompting' | 'loaded';

export interface ImagePromptProps {
  state: ImagePromptState;
  onLoadImages: () => void;
  onAlwaysForSender: () => void;
}

/** Remote images and trackers stay off until the reader approves, as in ordinary email. */
export function ImagePrompt({ state, onLoadImages, onAlwaysForSender }: ImagePromptProps) {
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
