import { Switch } from '@news-reader/ui';
import type { FeedApi } from '../../data/feedApi';
import { useShowHidden } from '../../feed/showHidden';

/** Settings › Feed: "Show hidden items" (spec 122), off again when News reader is reopened. */
export function SettingsFeed({ feed }: { feed: FeedApi }) {
  const [showHidden, setShowHidden] = useShowHidden(feed);
  return (
    <section aria-labelledby="nr-settings-feed">
      <h2 className="nr-label" id="nr-settings-feed">
        Feed
      </h2>
      <div className="nr-settings__switchrow">
        <span className="nr-settings__setuptext">
          <span aria-hidden="true">Show hidden items</span>
          <span className="nr-settings__setupnote">Turns off when you reopen News reader</span>
        </span>
        <Switch label="Show hidden items" checked={showHidden} onChange={setShowHidden} />
      </div>
    </section>
  );
}
