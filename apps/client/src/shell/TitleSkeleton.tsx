/**
 * Stands where a header's title goes while its data is on the way (spec 130), never stand-in words.
 * The non-breaking space keeps the heading's own line height, so nothing moves when the title comes.
 */
export function TitleSkeleton() {
  return (
    <span className="nr-titleskel">
      <span aria-hidden="true">&nbsp;</span>
      <span className="nr-sr-only">Loading</span>
    </span>
  );
}
