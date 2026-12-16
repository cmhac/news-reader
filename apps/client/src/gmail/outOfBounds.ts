/**
 * Mail the app never reads, in any Gmail path (spec 091): Spam, Trash, Sent and the reader's own
 * mail. Every Gmail search the app makes starts from this query. The Gmail worker uses the same
 * rule; both sides are pinned to services/gmail/newsletters/tests/fixtures/out-of-bounds.json.
 */
export const OUT_OF_BOUNDS_QUERY = '-in:spam -in:trash -in:sent -from:me';
