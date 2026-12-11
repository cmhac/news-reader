import type { FeedEntry } from '@news-reader/contracts';
import { EmptyState, LetterFrame, type ImagesState } from '@news-reader/ui';
import { useEffect, useMemo, useRef, useState, type SyntheticEvent } from 'react';
import type { FeedApi } from '../data/feedApi';
import type { NewsletterApi, Sender } from '../data/sendersApi';
import { prepareNewsletter } from '../feed/newsletterHtml';
import { useFrameMode } from '../feed/useFrameMode';
import { preloadImages } from '../feed/preloadImages';
import { senderName } from '../senders/labels';
import { shareItem } from '../feed/share';
import { shellKind, type ShellKind } from '../native/appLink';
import { openLink } from '../native/openLink';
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
  /** Where the app runs; decides how links inside the newsletter open (spec 033). */
  kind?: ShellKind;
}

const LONG_DATE = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});

/**
 * The frame never runs the newsletter's scripts. On desktop and the web a link leaves as a pop-up
 * (default browser or new tab). In the phone shells a pop-up would leave for the browser app, so
 * there the app reads the frame's clicks and opens links in the browser view (spec 033, R4).
 */
export const LETTER_SANDBOX = 'allow-popups allow-popups-to-escape-sandbox';
export const PHONE_LETTER_SANDBOX = `allow-same-origin ${LETTER_SANDBOX}`;
export const LINK_NOT_OPENED = 'This link cannot be opened.';

/** Images for this opening: hidden, loaded once, or loaded because the sender is set to always. */
type Images = 'hide' | 'once' | 'always';

export const IMAGES_NOT_SAVED =
  'That setting was not saved. Try again; images load for this newsletter only.';

/** A newsletter in the in-app frame: sanitised HTML in a sandboxed frame that cannot reach the network. */
export function Letter({
  id,
  api,
  senders,
  entry,
  wide,
  onBack,
  onMarkRead,
  kind = shellKind(),
}: LetterProps) {
  const phone = kind === 'phone';
  const [fetched, setFetched] = useState<FeedEntry | null | undefined>(undefined);
  const [html, setHtml] = useState<string | null | undefined>(undefined);
  const [localRead, setLocalRead] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [linkFailed, setLinkFailed] = useState(false);
  const [senderRow, setSenderRow] = useState<Sender | null>(null);
  const [images, setImages] = useState<Images>('hide');
  const [failed, setFailed] = useState<Set<string> | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  // Spec 041: an open letter follows the app's mode (or the device's) as it changes.
  const frame = useFrameMode();
  const shown = entry ?? fetched ?? undefined;
  const inList = entry !== undefined;
  const senderId = shown?.sender_id ?? null;
  const section = useRef<HTMLElement>(null);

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
  }, [api, id]);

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
  const subject = shown?.item.title ?? 'Newsletter';
  const date = shown ? LONG_DATE.format(new Date(shown.feed_time)) : undefined;
  // Phones (spec 039): date and subject scroll with the letter, inside its frame.
  const prepared = useMemo(
    () =>
      html
        ? prepareNewsletter(html, {
            mode: frame,
            images: mode === 'load' && failed ? 'load' : 'hide',
            failed: failed ?? undefined,
            narrow: !wide,
            head: wide ? undefined : { date, subject },
          })
        : null,
    [html, frame, mode, failed, wide, date, subject],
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
  const imagesState: ImagesState =
    !prepared || prepared.hiddenImages === 0
      ? 'hidden'
      : images === 'always'
        ? 'always'
        : images === 'once'
          ? 'loaded'
          : 'prompting';
  const read = shown ? shown.is_read : localRead;
  const sender = shown?.source_name ?? 'Newsletter';

  // Phones only (the frame is same-origin there): a click on a web link in the newsletter opens it
  // in the browser view, and scrolling closes the images menu. A hidden picture moves focus to the
  // banner's Load images while the banner shows (spec 047), else opens the images menu (spec 039).
  const catchLinks = (event: SyntheticEvent<HTMLIFrameElement>) => {
    event.currentTarget.contentWindow?.addEventListener('scroll', () => setMenuOpen(false));
    event.currentTarget.contentDocument?.addEventListener('click', (click) => {
      if ((click.target as Element | null)?.closest?.('.nr-remote-image')) {
        click.preventDefault();
        const load = section.current?.querySelector<HTMLButtonElement>('.nr-images-banner__load');
        if (load) load.focus();
        else setMenuOpen(true);
        return;
      }
      const link = (click.target as Element | null)?.closest?.('a[href]');
      const href = link?.getAttribute('href') ?? '';
      if (!/^https?:/i.test(href)) return;
      click.preventDefault();
      void openLink(href, kind).then((opened) => setLinkFailed(!opened));
    });
  };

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
        {wide ? (
          <div className="nr-letter__head">
            <p className="nr-letter__sender">{sender}</p>
            {date ? (
              <time className="nr-letter__date" dateTime={shown?.feed_time}>
                {date}
              </time>
            ) : null}
            {/* Beside the feed (desktop) the page's h1 is "Feed". */}
            <h2 className="nr-letter__subject">{subject}</h2>
          </div>
        ) : (
          // Phones: the subject shows inside the letter; the page keeps its h1 (spec 039, FR-012).
          <h1 className="nr-sr-only">{subject}</h1>
        )}
        <iframe
          title={`Newsletter: ${subject}`}
          className="nr-letter__frame"
          sandbox={phone ? PHONE_LETTER_SANDBOX : LETTER_SANDBOX}
          srcDoc={clean}
          onLoad={phone ? catchLinks : undefined}
        />
      </div>
    );
  }

  return (
    <section ref={section} className="nr-letter" aria-label={`Newsletter from ${sender}`}>
      {notice ? (
        <p role="status" className="nr-sr-only">
          {notice}
        </p>
      ) : null}
      <LetterFrame
        read={read}
        layout={wide ? 'toolbar' : 'stacked'}
        sender={sender}
        notices={
          imageError || linkFailed ? (
            <>
              {imageError ? (
                <p role="alert" className="nr-message nr-letter__alert">
                  {imageError}
                </p>
              ) : null}
              {linkFailed ? (
                <p role="alert" className="nr-message nr-letter__alert">
                  {LINK_NOT_OPENED}
                </p>
              ) : null}
            </>
          ) : undefined
        }
        onBackToFeed={onBack}
        onMarkUnread={() => {
          setLocalRead(false);
          onMarkRead(false);
        }}
        onShare={() =>
          void shareItem({ title: subject, text: sender, url: shown?.item.url ?? '' }).then(
            (done) => setNotice(done === 'copied' ? 'Link copied.' : null),
          )
        }
        images={{
          state: imagesState,
          open: menuOpen,
          onOpenChange: setMenuOpen,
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
      </LetterFrame>
    </section>
  );
}
