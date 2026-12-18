import { TextSizeSlider } from '@news-reader/ui';
import { TEXT_SIZES } from '../../settings/textSize';
import { useTextSize } from '../../settings/useTextSize';

const STEPS = TEXT_SIZES.map((t) => t.label);

/** Font size (spec 097): one slider for the whole app on this device, with a sample paragraph. */
export function SettingsTextSize() {
  const size = useTextSize();
  return (
    <section aria-labelledby="nr-settings-text-size" className="nr-settings__text-size">
      <h2 className="nr-label" id="nr-settings-text-size">
        Font size
      </h2>
      <TextSizeSlider value={size.index} steps={STEPS} onChange={size.chooseIndex} />
      <p className="nr-settings__hint">Applies to this device only.</p>
      <p className="nr-settings__sample">
        The quick brown fox jumps over the lazy dog. This is how text looks across the app and in
        newsletters.
      </p>
    </section>
  );
}
