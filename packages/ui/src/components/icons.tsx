import type { ReactNode } from 'react';

const Svg = ({ children, name }: { children: ReactNode; name?: string }) => (
  <svg
    data-icon={name}
    className="nr-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="square"
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const ChevronLeft = () => (
  <Svg>
    <path d="M15 5l-7 7 7 7" />
  </Svg>
);
export const Share = () => (
  <Svg>
    <path d="M12 4v11M7 9l5-5 5 5M5 14v6h14v-6" />
  </Svg>
);
export const FeedIcon = () => (
  <Svg>
    <path d="M4 6h16M4 12h16M4 18h10" />
  </Svg>
);
export const MailIcon = () => (
  <Svg>
    <rect x="3" y="6" width="18" height="12" />
    <path d="M3 7l9 6 9-6" />
  </Svg>
);
export const NewsIcon = () => (
  <Svg>
    <path d="M4 5h13v14H4zM17 9h3v10h-3M7 9h7M7 12.5h7M7 16h4" />
  </Svg>
);
export const SourcesIcon = () => (
  <Svg>
    <rect x="4" y="4" width="7" height="7" />
    <rect x="13" y="4" width="7" height="7" />
    <rect x="4" y="13" width="7" height="7" />
    <rect x="13" y="13" width="7" height="7" />
  </Svg>
);
export const SettingsIcon = () => (
  <Svg>
    <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
    <circle cx="16" cy="7" r="2" />
    <circle cx="8" cy="17" r="2" />
  </Svg>
);
export const AdminIcon = () => (
  <Svg>
    <path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" />
    <path d="M9 12l2 2 4-4" />
  </Svg>
);
export const Check = () => (
  <svg
    className="nr-icon nr-icon--small"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="4"
    aria-hidden="true"
  >
    <path d="M5 12l5 5 9-10" />
  </svg>
);
/** Remote images load (spec 039). */
export const ImageIcon = () => (
  <Svg name="image">
    <rect x="3" y="5" width="18" height="14" />
    <circle cx="9" cy="10" r="1.6" />
    <path d="M21 16l-5-5-9 8" />
  </Svg>
);
/** Remote images are hidden (spec 039). */
export const ImageOffIcon = () => (
  <Svg name="image-off">
    <rect x="3" y="5" width="18" height="14" />
    <path d="M3 5l18 14" />
  </Svg>
);
/** Hide an item from the feed (spec 043). */
export const EyeOffIcon = () => (
  <Svg name="eye-off">
    <path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 9 6 9 6a15 15 0 0 1-3.2 3.7M6.3 7.8C4.2 9.4 3 12 3 12s4 6 9 6a8.6 8.6 0 0 0 4-1" />
  </Svg>
);
/** More actions, drawn as three dots (spec 043). */
export const MoreIcon = () => (
  <svg
    data-icon="more"
    className="nr-icon"
    viewBox="0 0 24 24"
    fill="currentColor"
    stroke="none"
    aria-hidden="true"
  >
    <circle cx="5" cy="12" r="1.6" />
    <circle cx="12" cy="12" r="1.6" />
    <circle cx="19" cy="12" r="1.6" />
  </svg>
);
export const CloseIcon = () => (
  <Svg name="close">
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
);
/** Mark read: an open envelope (spec 057). */
export const MailOpenIcon = () => (
  <Svg name="mail-open">
    <path d="M3 10l9-6 9 6v10H3zM3 10l9 6 9-6" />
  </Svg>
);
/** Mark unread: a closed envelope with a dot (spec 057). */
export const MailUnreadIcon = () => (
  <Svg name="mail-unread">
    <path d="M3 6h12M3 6v13h18v-8M3 6l9 7 3-2.3" />
    <circle cx="19" cy="6" r="2" />
  </Svg>
);
/** Stop following a newsletter: a circle with a bar (spec 057). */
export const StopFollowingIcon = () => (
  <Svg name="stop-following">
    <circle cx="12" cy="12" r="8" />
    <path d="M8 12h8" />
  </Svg>
);
/** Stop sharing: a broken link (spec 057). */
export const LinkOffIcon = () => (
  <Svg name="link-off">
    <path d="M9 7H7a5 5 0 0 0 0 10h2M15 7h2a5 5 0 0 1 0 10h-2M4 4l16 16" />
  </Svg>
);
/** Open elsewhere (spec 057, feed menu). */
export const ExternalIcon = () => (
  <Svg name="external">
    <path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" />
  </Svg>
);
/** Add new sources (spec 084). */
export const PlusIcon = () => (
  <Svg name="plus">
    <path d="M12 5v14M5 12h14" />
  </Svg>
);
/** A ribbon bookmark (spec 100): outlined when not saved, filled when saved, so the two differ by
 * shape and not only by colour (E-reader). Also the Saved place's icon. */
const BOOKMARK = 'M6 3h12v18l-6-4.5L6 21z';
export const BookmarkIcon = ({ filled = false }: { filled?: boolean }) => (
  <svg
    data-icon={filled ? 'bookmark-filled' : 'bookmark'}
    className="nr-icon"
    viewBox="0 0 24 24"
    fill={filled ? 'currentColor' : 'none'}
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="square"
    aria-hidden="true"
  >
    <path d={BOOKMARK} />
  </svg>
);
export const SavedIcon = () => <BookmarkIcon />;
/** Unsave in a menu: the bookmark with a cross (spec 100). */
export const UnsaveIcon = () => (
  <Svg name="unsave">
    <path d={BOOKMARK} />
    <path d="M9.5 8.5l5 5M14.5 8.5l-5 5" />
  </Svg>
);

export const SearchIcon = () => (
  <Svg name="search">
    <circle cx="10.5" cy="10.5" r="6" />
    <path d="M15 15l5 5" />
  </Svg>
);
export const ChevronUp = () => (
  <Svg>
    <path d="M6 15l6-6 6 6" />
  </Svg>
);
export const ChevronDown = () => (
  <Svg>
    <path d="M6 9l6 6 6-6" />
  </Svg>
);

/** Spec 110: Add to collection, a bookmark with a plus. */
export const CollectionAddIcon = () => (
  <Svg name="collection-add">
    <path d={BOOKMARK} />
    <path d="M12 7v6M9 10h6" />
  </Svg>
);
/** Spec 110: Remove from a collection. */
export const RemoveIcon = () => (
  <Svg name="remove">
    <path d="M4 12h16" />
  </Svg>
);
/** Spec 110: Rename. */
export const RenameIcon = () => (
  <Svg name="rename">
    <path d="M4 20h4L20 8l-4-4L4 16z" />
  </Svg>
);
/** Spec 110: Delete. */
export const DeleteIcon = () => (
  <Svg name="delete">
    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
  </Svg>
);
/** Spec 110: a row that opens something, pointing forward. */
export const ChevronRight = () => (
  <Svg name="chevron-right">
    <path d="M9 5l7 7-7 7" />
  </Svg>
);
/** Spec 110: a tick in a checkbox. */
export const CheckIcon = () => (
  <Svg name="check">
    <path d="M5 12l5 5 9-10" />
  </Svg>
);
/** Wrong topic… (spec 113): a label tag. */
export const TagIcon = () => (
  <Svg name="tag">
    <path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9z" />
    <circle cx="7.5" cy="7.5" r="1.5" />
  </Svg>
);
/** Not the same story (spec 113): two cards pulled apart. */
export const SplitIcon = () => (
  <Svg name="split">
    <path d="M4 5h7v6H4zM13 13h7v6h-7zM14 4l6 6M20 4l-6 6" />
  </Svg>
);
/** None of these fit (spec 113). */
export const NoneIcon = () => (
  <Svg name="none">
    <circle cx="12" cy="12" r="8" />
    <path d="M6.5 17.5l11-11" />
  </Svg>
);
/** Busier than usual (spec 121): a line rising to the right. */
export const RisingIcon = () => (
  <Svg name="rising">
    <path d="M4 18l6-6 4 4 6-9M14 7h6v6" />
  </Svg>
);
/** The handle that moves a row up or down (spec 121). */
export const MoveIcon = () => (
  <Svg name="move">
    <path d="M5 9h14M5 15h14" />
  </Svg>
);

/** Spec 149: the reading queue, and nothing else. Filled when it has items or the item is in it. */
export const StackIcon = ({ filled = false }: { filled?: boolean }) => (
  <Svg name={filled ? 'stack-filled' : 'stack'}>
    <rect x="4" y="11" width="16" height="9" fill={filled ? 'currentColor' : 'none'} />
    <path d="M6.5 7h11M9 3h6" />
  </Svg>
);
