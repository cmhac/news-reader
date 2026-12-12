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
