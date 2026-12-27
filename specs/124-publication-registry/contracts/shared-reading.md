# The shared-links stage of a pass

Order of a pass: official accounts, engagement counts, shared links, deletion.

1. Skip when no active outlet is on trial or on. When `SHARER_KEY` is missing, record a failed read ("SHARER_KEY is not set") and stop.
2. Start at the last `read_through`, less 5 seconds. With none, start 10 minutes ago. Older than 24 hours: start 24 hours ago and record the gap.
3. Read until an event is as new as the pass start, for at most 120 seconds, and never past 540 seconds of the whole pass.
4. If the first event is more than 5 minutes after the start point, record a gap.
5. Keep an event when it is a new post, not a reply, not dated more than 24 hours before it arrived, by an account that isn't listed, with a link preview whose address belongs to an outlet on trial or on. A link typed in the text with no preview doesn't count.
6. Follow a short link only through a service that belongs to one outlet, at most 50 new ones a pass.
7. Drop addresses with no date (R8).
8. Record, ask what is ready, add, fill pictures, then save `read_through`. Saving last means a crash repeats work and loses nothing.

A failure in this stage is recorded in `shared_reads` and never changes the run's status or an account's result. The two servers take turns, each carrying on from the last post read. The stage gives up when both fail in a row without delivering anything new.

The printed report gives counts only: posts read, links matched, stories added, gap, seconds. It never prints an account, a link or a headline.
