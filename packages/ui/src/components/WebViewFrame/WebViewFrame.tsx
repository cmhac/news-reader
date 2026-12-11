import type { ReactNode } from 'react';
import { Button } from '../Button/Button';
import { ChevronLeft, ChevronRight, External, Lock, Mail, Refresh, Share } from '../icons';
import '../shared.css';
import { ImagePrompt, type ImagePromptProps } from './ImagePrompt';
import './WebViewFrame.css';

export interface WebViewFrameProps {
  /** The page's host, or the newsletter's name. */
  host: string;
  secure: boolean;
  kind: 'page' | 'newsletter';
  canGoBack: boolean;
  canGoForward: boolean;
  /** Whether the item is read; "Mark unread" is only offered for a read item. */
  read: boolean;
  /** "stacked": top bar and bottom bar (phone). "toolbar": one bar on top (desktop). */
  layout?: 'stacked' | 'toolbar';
  onBackToFeed: () => void;
  onRefresh: () => void;
  onPageBack: () => void;
  onPageForward: () => void;
  onMarkUnread: () => void;
  onShare: () => void;
  imagePrompt?: ImagePromptProps;
  /** Opens the current page in the system browser (spec 029). Offered for pages only. */
  onOpenExternal?: () => void;
  /** A page is loading: a thin line shows under the top bar (spec 029). */
  loading?: boolean;
  /** The publisher's page or the newsletter's sanitised HTML, shown as is. */
  children: ReactNode;
}

const IconButton = ({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) => (
  <button
    type="button"
    className="nr-frame__icon"
    aria-label={label}
    onClick={onClick}
    disabled={disabled}
  >
    {children}
  </button>
);

/** The minimal frame around an opened item. It draws chrome only; loading and sanitising belong to the client. */
export function WebViewFrame(props: WebViewFrameProps) {
  const { host, secure, kind, canGoBack, canGoForward, read, layout = 'stacked', children } = props;
  const pill = (
    <div className="nr-frame__pill">
      {kind === 'newsletter' ? (
        <Mail />
      ) : secure ? (
        <span data-icon="lock" className="nr-frame__lock">
          <Lock />
        </span>
      ) : (
        <span className="nr-sr-only">Not secure</span>
      )}
      <span className="nr-frame__host">{host}</span>
    </div>
  );
  const pageBack = (
    <IconButton label="Back in page" onClick={props.onPageBack} disabled={!canGoBack}>
      <ChevronLeft />
    </IconButton>
  );
  const pageForward = (
    <IconButton label="Forward" onClick={props.onPageForward} disabled={!canGoForward}>
      <ChevronRight />
    </IconButton>
  );
  const refresh = (
    <IconButton label="Refresh" onClick={props.onRefresh}>
      <Refresh />
    </IconButton>
  );
  const markUnread = (
    <Button onClick={props.onMarkUnread} disabled={!read}>
      Mark unread
    </Button>
  );
  const share = (
    <IconButton label="Share" onClick={props.onShare}>
      <Share />
    </IconButton>
  );
  const openExternal =
    kind === 'page' && props.onOpenExternal ? (
      <IconButton label="Open in browser" onClick={props.onOpenExternal}>
        <External />
      </IconButton>
    ) : null;
  const progress = props.loading ? (
    <div className="nr-frame__progress" role="progressbar" aria-label="Loading page" />
  ) : null;
  const backToFeed = (
    <button type="button" className="nr-frame__back" onClick={props.onBackToFeed}>
      <ChevronLeft />
      Feed
    </button>
  );
  const prompt =
    kind === 'newsletter' && props.imagePrompt ? <ImagePrompt {...props.imagePrompt} /> : null;

  if (layout === 'toolbar') {
    return (
      <div className="nr-frame nr-frame--toolbar">
        <div className="nr-frame__bar">
          {backToFeed}
          {pageBack}
          {pageForward}
          {refresh}
          {pill}
          {markUnread}
          {openExternal}
          {share}
        </div>
        {progress}
        {prompt}
        <div className="nr-frame__content">{children}</div>
      </div>
    );
  }
  return (
    <div className="nr-frame">
      <div className="nr-frame__bar">
        {backToFeed}
        {pill}
        {refresh}
      </div>
      {progress}
      {prompt}
      <div className="nr-frame__content">{children}</div>
      <div className="nr-frame__bar nr-frame__bar--bottom">
        {pageBack}
        {pageForward}
        <span className="nr-frame__spacer" />
        {markUnread}
        {openExternal}
        {share}
      </div>
    </div>
  );
}
