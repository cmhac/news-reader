# Research

**Why newsletters stay unread.** The share is measured on the whole email's height, so a footer, promotions and links count toward it. In the dev data, 6 of 15 newsletters recorded as started had no read mark (Jan 1, 2027). That footers are the cause is an inference: rendered footer heights were not measured, to avoid copying mail out of the database.

**Also found.** Scrolling does not count until pictures are checked, at most 8 seconds (`preloadImages.ts`). Left as is (spec 128 rule).

**Decision: split the two shares.** One constant served both "scrolled this far" and "this much fits on screen". At 50% the second would mark a newsletter read by time with half unseen, so it keeps 80%.

**Why read ones linger.** The 2 minutes only counts while the feed is on screen, and on a phone that is a few seconds per visit. A reload brought them back for 24 hours.
