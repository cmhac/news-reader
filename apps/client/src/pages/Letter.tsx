import type { FeedEntry } from '@news-reader/contracts';
import { EmptyState, WebViewFrame, type ImagePromptState } from '@news-reader/ui';
import { useEffect, useMemo, useState } from 'react';
import type { FeedApi } from '../data/feedApi';
import type { NewsletterApi, Sender } from '../data/sendersApi';
import { frameMode, prepareNewsletter } from '../feed/newsletterHtml';
import { preloadImages } from '../feed/preloadImages';
import { senderName } from '../senders/labels';
import { shareItem } from '../feed/share';
import { FeedSkeleton } from './FeedStates';

export interface LetterProps {
  id: string;
  api: FeedApi;
  senders: NewsletterApi;
  /** The entry when it is in the loaded list; otherwise it is fetched. */
  entry: FeedEntry | undefined;
  wide: boolean;
  onBack: () => void;
  onMarkRead: (read: boolean) => void;
}

const LONG_DATE = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});

/** In-page back and forward stay disabled: links in a newsletter leave in a new tab. */
const noop = Function.prototype as () => void;

/** Images for this opening: hidden, loaded once, or loaded because the sender is set to always. */
type Images = 'hide' | 'once' | 'always';

export const IMAGES_NOT_SAVED =
  'That setting was not saved. Try again; images load for this newsletter only.';

/** A newsletter in the in-app frame: sanitised HTML in a sandboxed frame that cannot reach the network. */
export function Letter({ id, api, senders, entry, wide, onBack, onMarkRead }: LetterProps) {
  const [fetched, setFetched] = useState<FeedEntry | null | undefined>(undefined);
  const [html, setHtml] = useState<string | null | undefined>(undefined);
  const [reload, setReload] = useState(0);
  const [localRead, setLocalRead] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [senderRow, setSenderRow] = useState<Sender | null>(null);
  const [images, setImages] = useState<Images>('hide');
  const [failed, setFailed] = useState<Set<string> | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const shown = entry ?? fetched ?? undefined;
  const inList = entry !== undefined;
  const senderId = shown?.sender_id ?? null;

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

  useEffect(() => {
    let live = true;
    setHtml(undefined);
    api.newsletterBody(id).then(
      (body) => live && setHtml(body),
      () => live && setHtml(null),
    );
    return () => {
      live = false;
    };
  }, [api, id, reload]);

  // The sender's setting decides whether images load at once.
  useEffect(() => {
    if (!senderId) return;
    let live = true;
    senders.sender(senderId).then(
      (row) => {
        if (!live || !row) return;
        setSenderRow(row);
        if (row.always_load_remote_images) setImages('always');
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [senders, senderId]);

  const mode = images === 'hide' ? 'hide' : 'load';
  const prepared = useMemo(
    () =>
      html
        ? prepareNewsletter(html, {
            mode: frameMode(document.documentElement),
            images: mode === 'load' && failed ? 'load' : 'hide',
            failed: failed ?? undefined,
          })
        : null,
    [html, mode, failed],
  );
  const urls = prepared?.imageUrls.join('\n') ?? '';

  // Check each picture before the frame shows it, so a broken one shows its alt text instead.
  useEffect(() => {
    if (mode !== 'load' || !urls) return;
    let live = true;
    void preloadImages(urls.split('\n')).then((bad) => live && setFailed(bad));
    return () => {
      live = false;
    };
  }, [mode, urls]);

  const clean = prepared?.html ?? null;
  const always = (row: Sender, on: boolean) => {
    setImageError(null);
    setFailed(on ? failed : null);
    setImages(on ? 'always' : 'hide');
    senders.setAlwaysLoad(row.id, on).then(
      () => setSenderRow({ ...row, always_load_remote_images: on }),
      () => {
        setImages(on ? 'once' : 'hide');
        setImageError(IMAGES_NOT_SAVED);
      },
    );
  };
  const promptState: ImagePromptState =
    !prepared || prepared.hiddenImages === 0
      ? 'hidden'
      : images === 'always'
        ? 'always'
        : images === 'once'
          ? 'loaded'
          : 'prompting';
  const read = shown ? shown.is_read : localRead;
  const sender = shown?.source_name ?? 'Newsletter';
  const subject = shown?.item.title ?? 'Newsletter';
  const Subject = wide ? 'h2' : 'h1';

  let content;
  if (html === undefined) {
    content = (
      <div className="nr-letter__state">
        <FeedSkeleton />
      </div>
    );
  } else if (clean === null) {
    content = (
      <div className="nr-letter__state">
        <EmptyState
          title="This newsletter is no longer available."
          body="It may have been removed when Gmail was disconnected."
        />
      </div>
    );
  } else {
    content = (
      <div className="nr-letter__paper">
        <div className="nr-letter__head">
          <p className="nr-letter__sender">{sender}</p>
          {shown ? (
            <time className="nr-letter__date" dateTime={shown.feed_time}>
              {LONG_DATE.format(new Date(shown.feed_time))}
            </time>
          ) : null}
          {/* Beside the feed (desktop) the page's h1 is "Feed"; alone (phone) the subject is the h1. */}
          <Subject className="nr-letter__subject">{subject}</Subject>
        </div>
        <iframe
          title={`Newsletter: ${subject}`}
          className="nr-letter__frame"
          sandbox="allow-popups allow-popups-to-escape-sandbox"
          srcDoc={clean}
        />
      </div>
    );
  }

  return (
    <section className="nr-letter" aria-label={`Newsletter from ${sender}`}>
      {imageError ? (
        <p role="alert" className="nr-message nr-letter__alert">
          {imageError}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="nr-sr-only">
          {notice}
        </p>
      ) : null}
      <WebViewFrame
        host={`${sender} · newsletter`}
        secure
        kind="newsletter"
        canGoBack={false}
        canGoForward={false}
        read={read}
        layout={wide ? 'toolbar' : 'stacked'}
        onBackToFeed={onBack}
        onRefresh={() => setReload((n) => n + 1)}
        onPageBack={noop}
        onPageForward={noop}
        onMarkUnread={() => {
          setLocalRead(false);
          onMarkRead(false);
        }}
        onShare={() =>
          void shareItem({ title: subject, text: sender, url: shown?.item.url ?? '' }).then(
            (done) => setNotice(done === 'copied' ? 'Link copied.' : null),
          )
        }
        imagePrompt={{
          state: promptState,
          sender: senderRow ? senderName(senderRow) : sender,
          onLoadImages: () => {
            setImageError(null);
            setImages('once');
          },
          onAlwaysForSender: senderRow ? () => always(senderRow, true) : undefined,
          onStop: senderRow ? () => always(senderRow, false) : undefined,
        }}
      >
        {content}
      </WebViewFrame>
    </section>
  );
}
