/**
 * Which changes to the pinned group need the feed's place-keeping (spec 098).
 *
 * A read newsletter that leaves the group (spec 080) is a leaving row, and a newsletter that joins
 * it (spec 076) is an arrival. A row the reader hid, or brought back with Undo, is neither: with
 * no adjustment the rows above it stay still and the rows below close or open the gap.
 */
export function pinnedChanges(
  before: readonly string[],
  after: readonly string[],
  hidden: ReadonlySet<string>,
): { leaving: string[]; arrived: boolean } {
  const now = new Set(after);
  const was = new Set(before);
  return {
    leaving: before.filter((id) => !now.has(id) && !hidden.has(id)),
    arrived: after.some((id) => !was.has(id) && !hidden.has(id)),
  };
}
