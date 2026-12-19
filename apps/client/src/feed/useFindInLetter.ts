import { useCallback, useEffect, useRef, useState } from 'react';
import { clearMarks, markMatches, pageOfMark, scrollToMark, setCurrent } from './findInLetter';

export interface FindOptions {
  /** The open newsletter's frame document, when it has loaded. */
  getDoc: () => Document | null | undefined;
  /** E-reader pages: the page (from 0) of the current match; scrolling is the app's job there. */
  paged: boolean;
  onPage: (page: number) => void;
  /** Called after marks are added or removed, so E-reader pages are measured again. */
  onMarked: () => void;
}

/**
 * The search state of one open newsletter (spec 109, data-model.md "Search"): whether the bar is
 * shown, what was typed, and which match is current. It lives in memory only and starts again when
 * the newsletter changes. The frame is rebuilt for a new text size, mode or picture check, so
 * `reapply` puts the marks back into a new frame, keeping the query and the current match (FR-013).
 */
export function useFindInLetter(options: FindOptions) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const [total, setTotal] = useState(0);
  const opts = useRef(options);
  opts.current = options;
  const state = useRef({ open, query, index });
  state.current = { open, query, index };

  /** Brings the current match into view: scrolls, or turns to its E-reader page. */
  const show = useCallback((doc: Document, at: number) => {
    const mark = setCurrent(doc, at);
    if (!mark) return;
    if (opts.current.paged) opts.current.onPage(pageOfMark(doc, mark));
    else scrollToMark(mark);
  }, []);

  const run = useCallback(
    (doc: Document, text: string, wanted: number) => {
      const count = markMatches(doc, text);
      opts.current.onMarked();
      const at = count === 0 ? 0 : Math.min(Math.max(wanted, 1), count);
      setTotal(count);
      setIndex(at);
      if (at > 0) show(doc, at);
    },
    [show],
  );

  // A new query starts at its first match.
  useEffect(() => {
    if (!open) return;
    const doc = opts.current.getDoc();
    if (doc) run(doc, query, 1);
  }, [open, query, run]);

  const step = (by: number) => {
    const doc = opts.current.getDoc();
    if (!doc || total === 0) return;
    const at = ((index - 1 + by + total) % total) + 1;
    setIndex(at);
    show(doc, at);
  };

  return {
    open,
    query,
    index,
    total,
    show: () => setOpen(true),
    hide: () => {
      const doc = opts.current.getDoc();
      if (doc) {
        clearMarks(doc);
        opts.current.onMarked();
      }
      setOpen(false);
      setQuery('');
      setIndex(0);
      setTotal(0);
    },
    setQuery,
    next: () => step(1),
    previous: () => step(-1),
    /** A new frame has loaded: mark it again if a search is open. */
    reapply: (doc: Document) => {
      const now = state.current;
      if (now.open && now.query) run(doc, now.query, now.index);
    },
  };
}
