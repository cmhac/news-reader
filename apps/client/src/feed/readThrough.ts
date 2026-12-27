/** How much of a newsletter the reader gets through before it counts as read (spec 128). */
export const READ_AT = 0.8;
/** One that mostly fits on the screen counts after this long on it instead. */
export const DWELL_MS = 5000;

/** Where a scrolled newsletter is: pixels scrolled past, the screen's height and the full height. */
export interface Extent {
  top: number;
  view: number;
  height: number;
}

/** The share of the newsletter that has reached the bottom of the screen (0 before it is laid out). */
export const seenShare = ({ top, view, height }: Extent): number =>
  height > 0 ? (top + view) / height : 0;

/** Whether so much of it fits on the screen that there is nothing to scroll through. */
export const mostlyFits = (at: Extent): boolean => seenShare({ ...at, top: 0 }) >= READ_AT;

/** What the reader's own movement amounts to. */
export interface Progress {
  /** They got into it: moved by at least a screen, or turned a page. */
  started: boolean;
  /** They reached 80% of it. */
  finished: boolean;
}

const NOTHING: Progress = { started: false, finished: false };

/** The reader turned to page `page` (from 0) of `total` (E-reader). */
export const turnedTo = (page: number, total: number): Progress => ({
  started: true,
  finished: (page + 1) / total >= READ_AT,
});

/** Tells the reader's own scrolling from the app's, and measures it. */
export interface ScrollTracker {
  /** The app put the newsletter here: moving is measured from this place. */
  placed: (at: Extent) => void;
  /** The text was laid out again; how far the reader has moved is kept. */
  relaid: (at: Extent) => void;
  /** A scroll event: what the reader has done so far, or nothing when the app caused it. */
  scrolled: (at: Extent) => Progress;
}

export function trackScroll(start: Extent): ScrollTracker {
  let last = start;
  let from = start.top;
  const relaid = (at: Extent) => {
    from += at.top - last.top;
    last = at;
  };
  return {
    placed: (at) => {
      last = at;
      from = at.top;
    },
    relaid,
    scrolled: (at) => {
      // A new size moves the text by itself (clamping, scroll anchoring); so does the app.
      if (at.view !== last.view || at.height !== last.height) {
        relaid(at);
        return NOTHING;
      }
      if (at.top === last.top) return NOTHING;
      last = at;
      return {
        started: Math.abs(at.top - from) >= at.view,
        // One that mostly fits was that far along before they moved: it counts by time instead.
        finished: seenShare(at) >= READ_AT && !mostlyFits(at),
      };
    },
  };
}
