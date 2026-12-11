import type { ReactNode } from 'react';

const Svg = ({ children }: { children: ReactNode }) => (
  <svg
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
