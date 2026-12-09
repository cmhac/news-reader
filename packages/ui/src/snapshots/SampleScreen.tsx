import { useEffect, useState } from 'react';
import { FeedItem, type FeedItemModel } from '../components/FeedItem/FeedItem';
import { NavSidebar } from '../components/NavSidebar/NavSidebar';
import { NavTabs } from '../components/NavTabs/NavTabs';
import type { Place } from '../components/navItems';
import { Button } from '../components/Button/Button';
import { SourceRow } from '../components/SourceRow/SourceRow';
import { WebViewFrame } from '../components/WebViewFrame/WebViewFrame';
import { WIDE_QUERY } from '../tokens/tokens';
import { feed, noop, sources } from './fixtures';
import { ArticlePage, NewsletterPage } from './Publisher';

/** True at desktop width: the sidebar replaces the bottom tabs (FR-019). */
export const useWide = (): boolean => {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE_QUERY).matches);
  useEffect(() => {
    const m = window.matchMedia(WIDE_QUERY);
    const on = () => setWide(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return wide;
};

/** A screen built only from @news-reader/ui, used to prove the system needs no overrides (SC-004). */
export function SampleScreen() {
  const wide = useWide();
  const [place, setPlace] = useState<Place>('feed');
  const [open, setOpen] = useState<FeedItemModel | null>(null);
  const [read, setRead] = useState<Record<string, boolean>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const filter = (
    <>
      {sources.map((s) => (
        <SourceRow
          key={s.name}
          {...s}
          checked={checked[s.name] ?? s.checked}
          onToggle={() => setChecked((c) => ({ ...c, [s.name]: !(c[s.name] ?? s.checked) }))}
        />
      ))}
    </>
  );
  const nav = wide ? (
    <NavSidebar active={place} onChange={setPlace}>
      {filter}
    </NavSidebar>
  ) : null;

  const main = open ? (
    <WebViewFrame
      host={open.kind === 'newsletter' ? `${open.source} · newsletter` : 'theatlantic.com'}
      secure
      kind={open.kind === 'newsletter' ? 'newsletter' : 'page'}
      canGoBack={false}
      canGoForward={false}
      read={Boolean(read[open.headline])}
      layout={wide ? 'toolbar' : 'stacked'}
      onBackToFeed={() => setOpen(null)}
      onRefresh={noop}
      onPageBack={noop}
      onPageForward={noop}
      onMarkUnread={() => setRead((r) => ({ ...r, [open.headline]: false }))}
      onShare={noop}
      imagePrompt={
        open.kind === 'newsletter'
          ? { state: 'prompting', onLoadImages: noop, onAlwaysForSender: noop }
          : undefined
      }
    >
      {open.kind === 'newsletter' ? <NewsletterPage /> : <ArticlePage />}
    </WebViewFrame>
  ) : (
    <div className="nr-snap__scroll">
      <div className="nr-snap__head">
        <h2 className="nr-snap__title">Feed</h2>
        <Button>All sources ▾</Button>
      </div>
      {feed.map((item) => (
        <FeedItem
          key={item.headline}
          {...item}
          read={read[item.headline] ?? item.read}
          onOpen={() => {
            setRead((r) => ({ ...r, [item.headline]: true }));
            setOpen(item);
          }}
        />
      ))}
    </div>
  );

  return (
    <div className="nr-snap__screen" data-testid="sample-screen">
      {nav}
      <div className="nr-snap__screen-main">
        {main}
        {wide || open ? null : <NavTabs active={place} onChange={setPlace} />}
      </div>
    </div>
  );
}
