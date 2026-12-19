# Research: Keep my place in a newsletter

- **Decision**: keep the place on the device in `localStorage`. **Rationale**: the loss happens when the page is discarded and restarted, so memory state cannot help; sessionStorage may not survive a PWA process kill; no server keeps it private and avoids a contract change. **Alternative**: a database column per reader, rejected (spec 112 says device only).
- **Decision**: store a fraction (0 to 1) of the scrollable height, or of the pages in e-reader mode. **Rationale**: it survives text size, width, picture and mode changes, which rebuild the frame (spec 097 already does this with `keepAt`). **Alternative**: pixel offset, rejected.
- **Decision**: restore through the existing `keepAt` ref: when a frame loads and `keepAt` is empty, fill it from the remembered place, so `putBack` (scrolled) and `relayout` (paged) place it. **Rationale**: one code path, no extra history step (the frame is not navigated).
- **Decision**: while the content settles (pictures arriving), re-apply the place when the document height changes, until the reader scrolls or touches, or for 2 s at most. Saving is paused during that window unless the reader interacts, so the settling never overwrites the place. **Alternative**: apply once on load, rejected (the page grows as pictures load and the place drifts).
- **Decision**: save while reading (debounced about 250 ms), on `pagehide`, on `visibilitychange` to hidden, and on unmount. **Rationale**: a discarded PWA only gets those last events.
- **Decision**: a place at 97% or more is treated as finished and removed; entries older than 30 days are ignored; the 100 least recently saved are kept.
- **Decision**: clear on sign out and Gmail disconnect in `useConnection`.
- **Observed**: Playwright on a Pixel 7 profile: visibility, pagehide, focus and CDP freeze/resume keep the same iframe and scroll; `page.reload()` puts the frame at 0 (script in `/mnt/project-files/audit/letter-resume-repro.spec.ts`).
