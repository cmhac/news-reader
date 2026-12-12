import { Button } from '../Button/Button';
import { ImageOffIcon } from '../icons';
import './LetterFrame.css';

export interface ImagesBannerProps {
  /** Phones: one compact row with short labels (spec 047, clarify Q1). */
  compact?: boolean;
  /** The sender's name, for the compact "Always" button's accessible name. */
  sender?: string;
  /** Without it the banner only says images are hidden (the "notice" state of spec 023). */
  onLoadImages?: () => void;
  /** Left out when the sender is unknown. */
  onAlwaysForSender?: () => void;
}

/**
 * The prominent banner while a newsletter's remote images are hidden (spec 047, issue #84):
 * images and trackers stay off until the reader approves, as in ordinary email (spec 025). It has
 * no close control; it goes when images load, and the small images button takes over.
 */
export function ImagesBanner({
  compact = false,
  sender = 'this sender',
  onLoadImages,
  onAlwaysForSender,
}: ImagesBannerProps) {
  const text = !onLoadImages
    ? 'Remote images and trackers are hidden.'
    : compact
      ? 'Images hidden.'
      : 'Remote images and trackers are hidden until you load them.';
  return (
    <div
      role="region"
      aria-label="Remote images hidden"
      className={`nr-images-banner${compact ? ' nr-images-banner--compact' : ''}`}
    >
      <span className="nr-images-banner__text">
        <ImageOffIcon />
        {text}
      </span>
      {onLoadImages ? (
        <span className="nr-images-banner__actions">
          <Button className="nr-images-banner__load" onClick={onLoadImages}>
            Load images
          </Button>
          {onAlwaysForSender ? (
            <Button
              onClick={onAlwaysForSender}
              aria-label={compact ? `Always load images from ${sender}` : undefined}
            >
              {compact ? 'Always' : 'Always for this sender'}
            </Button>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}
