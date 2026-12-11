import type { FeedEntry } from '@news-reader/contracts';
import { Button, EmptyState, WebViewFrame } from '@news-reader/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FeedApi } from '../data/feedApi';
import { shareItem } from '../feed/share';
import {
  pageOf,
  type ArticleBridge,
  type ArticleState,
  type FrameRect,
} from '../native/articleBridge';
import { openTarget } from '../native/openTarget';
import { FeedSkeleton } from './FeedStates';

export interface ArticleProps {
  id: string;
  api: FeedApi;
  /** The entry when it is in the loaded list; otherwise it is fetched. */
  entry: FeedEntry | undefined;
  wide: boolean;
  /** Null on the web build, where articles open in a new tab instead. */
  bridge: ArticleBridge | null;
  onBack: () => void;
  onMarkRead: (read: boolean) => void;
}

/** Elements that cover the frame (item menu, source list, confirm sheet): the native page hides under them. */
const OVERLAY = '.nr-backdrop, [role="alertdialog"]';

/** True while a dialog or sheet is open anywhere on the page. */
function useOverlayOpen(): boolean {
  const [open, setOpen] = useState(() => document.querySelector(OVERLAY) !== null);
  useEffect(() => {
    const observer = new MutationObserver(() => setOpen(document.querySelector(OVERLAY) !== null));
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return open;
}

/**
 * A news or Bluesky item's page in the in-app frame (spec 029). The frame is drawn here; the
 * publisher page is a native web view that the bridge lays exactly over the frame's slot.
 */
export function Article({ id, api, entry, wide, bridge, onBack, onMarkRead }: ArticleProps) {
  const [fetched, setFetched] = useState<FeedEntry | null | undefined>(undefined);
  const [state, setState] = useState<ArticleState | null>(null);
  const [localRead, setLocalRead] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const slot = useRef<HTMLDivElement>(null);
  const covered = useOverlayOpen();
  const shown = entry ?? fetched;
  const inList = entry !== undefined;
  const start = shown?.item.url ?? '';
  const target = bridge ? openTarget('native', start) : 'tab';
  const failed = state?.failed ?? false;
  const visible = !failed && !covered;

  // Opened by its address (not from the list): load the entry and mark it read.
  useEffect(() => {
    if (inList) return;
    let live = true;
    onMarkRead(true);
    api.entry(id).then(
      (found) => live && setFetched(found),
      () => live && setFetched(null),
    );
    return () => {
      live = false;
    };
    // Only when the address changes (the component is keyed by id).
  }, [id]);

  const measure = useCallback((): FrameRect => {
    const r = (slot.current as HTMLDivElement).getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height, visible };
  }, [visible]);

  // Open the page once its address is known; close it when the frame goes away.
  const ready = bridge !== null && target === 'frame';
  useEffect(() => {
    if (!ready) return;
    const b = bridge as ArticleBridge;
    const stop = b.onState(setState);
    void b.open(start, measure());
    return () => {
      stop();
      void b.close();
    };
    // The page opens once per article; size and visibility follow below.
  }, [ready, start]);

  // Follow the frame's size, and hide the page under a dialog or behind the error message.
  useEffect(() => {
    if (!ready) return;
    const b = bridge as ArticleBridge;
    const send = () => void b.setRect(measure());
    send();
    const observer = new ResizeObserver(send);
    observer.observe(slot.current as HTMLDivElement);
    window.addEventListener('resize', send);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', send);
    };
  }, [ready, measure]);

  const read = shown ? shown.is_read : localRead;
  const source = shown?.source_name ?? 'the publisher';
  const title = shown?.item.title ?? 'Article';
  const current = state?.url || start;
  const page = pageOf(current);
  // Beside the feed (desktop) the page's h1 is "Feed"; alone (phone) the headline is the h1.
  const Heading = wide ? 'h2' : 'h1';

  let content;
  if (shown === undefined) {
    content = <FeedSkeleton />;
  } else if (shown === null) {
    content = (
      <EmptyState
        title="This item is no longer available."
        body="It may have been removed from the feed."
      />
    );
  } else if (target === 'tab') {
    content = (
      <EmptyState
        title="Articles open in a new tab here."
        body="Open it from the feed to read it at the publisher."
      />
    );
  } else if (target !== 'frame') {
    content = (
      <EmptyState
        title="This link opens in your browser."
        body="Only secure pages open inside the app."
        actions={<Button onClick={() => void bridge?.openExternal(start)}>Open in browser</Button>}
      />
    );
  } else if (failed) {
    content = (
      <EmptyState
        title="This page did not load."
        body="Check your connection and try again, or open it in your browser."
        actions={
          <Button variant="primary" onClick={() => void bridge?.reload()}>
            Try again
          </Button>
        }
      />
    );
  }

  return (
    <section className="nr-article" aria-label={`Article from ${source}`}>
      {notice ? (
        <p role="status" className="nr-sr-only">
          {notice}
        </p>
      ) : null}
      <Heading className="nr-sr-only">{title}</Heading>
      <WebViewFrame
        host={page.host}
        secure={page.secure}
        kind="page"
        canGoBack={state?.canGoBack ?? false}
        canGoForward={state?.canGoForward ?? false}
        read={read}
        layout={wide ? 'toolbar' : 'stacked'}
        loading={ready && (state === null || state.loading)}
        onBackToFeed={onBack}
        onRefresh={() => void bridge?.reload()}
        onPageBack={() => void bridge?.back()}
        onPageForward={() => void bridge?.forward()}
        onMarkUnread={() => {
          setLocalRead(false);
          onMarkRead(false);
        }}
        onShare={() =>
          void shareItem({ title, text: shown?.source_name, url: current }).then((done) =>
            setNotice(done === 'copied' ? 'Link copied.' : null),
          )
        }
        onOpenExternal={bridge ? () => void bridge.openExternal(current) : undefined}
      >
        <div ref={slot} className="nr-article__slot" data-testid="article-slot">
          {content ? <div className="nr-article__message">{content}</div> : null}
        </div>
      </WebViewFrame>
    </section>
  );
}
