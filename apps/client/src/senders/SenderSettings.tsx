import { Switch } from '@news-reader/ui';
import { useId, useState } from 'react';
import type { Sender } from '../data/sendersApi';
import { senderName } from './labels';
import { SenderCaret } from './SenderCaret';

/**
 * An approved sender's caret and, when open, its settings (spec 055): today only "Always load
 * images", which saves as before. Closed by default and on every visit; the closed row says
 * nothing about the setting (clarify Q1 A). Returns the caret and the panel separately, like
 * the waiting senders' recent emails (spec 052).
 */
export function useSenderSettings(
  sender: Sender,
  setAlwaysLoad: (id: string, on: boolean) => void,
): { caret: React.ReactNode; panel: React.ReactNode } {
  const [open, setOpen] = useState(false);
  const id = useId();
  const name = senderName(sender);
  return {
    caret: (
      <SenderCaret
        open={open}
        controls={id}
        label={`Settings for ${name}`}
        onClick={() => setOpen(!open)}
      />
    ),
    panel: open ? (
      <div id={id} className="nr-previews nr-sender-settings" role="group" aria-label={name}>
        <div className="nr-sender__setting">
          <span className="nr-sender__setting-text" aria-hidden="true">
            Always load images
          </span>
          <Switch
            checked={sender.always_load_remote_images}
            label="Always load images"
            onChange={(on) => setAlwaysLoad(sender.id, on)}
          />
        </div>
      </div>
    ) : null,
  };
}
