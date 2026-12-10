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
export const ChevronRight = () => (
  <Svg>
    <path d="M9 5l7 7-7 7" />
  </Svg>
);
export const Refresh = () => (
  <Svg>
    <path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" />
  </Svg>
);
export const Share = () => (
  <Svg>
    <path d="M12 4v11M7 9l5-5 5 5M5 14v6h14v-6" />
  </Svg>
);
export const External = () => (
  <Svg>
    <path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" />
  </Svg>
);
export const Lock = () => (
  <Svg>
    <path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5z" />
  </Svg>
);
export const Mail = () => (
  <Svg>
    <path d="M4 6h16v12H4zM4 7l8 6 8-6" />
  </Svg>
);
export const FeedIcon = () => (
  <Svg>
    <path d="M4 6h16M4 12h16M4 18h10" />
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
