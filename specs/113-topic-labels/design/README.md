# Spec 113 mockups: topic labels and story groups

Final mockups (round 2, option A): https://claude.ai/artifact/VjXwckZcN5F7aTM8rjcAj2 shows the three round 2 options Chris chose from. Round 1 (chips, topic pages, Topics list; replaced): https://claude.ai/artifact/DTSSmqfKxyxUHP2KDqk4MP.

**How these were made (rule from issue #191):** every board is a screenshot of the current app on branch `113-topic-labels` (main at 9aae3b9), `pnpm dev:web` with demo data, `?demo=1&mode=light|dark|eink`. Only the new pieces are added to the live page: the topic bar (phones, above the bottom tabs; computers, under the feed header), the filtered feed and its header line, the Wrong topic… menu row (outlined), the Wrong topic sheet, the bottom message with Undo (the app's existing undo bar), the story group fold, and the Admin › Topics tab. Headlines, topics, counts and outlet names are samples, not real data. Scripts: project files `design-113/shoot113c.cjs` (screens; `shoot113.cjs` and `shoot113b.cjs` made rounds 1 and 2), `design-113/boards113c.py` and `design-113/render-boards.cjs` (boards). PNGs at 2x in `png/`.

Current screens checked: the feed and its header (Sources button), feed cards (news and newsletters, unread newsletters section, day headings, "That is everything"), the bottom tabs, the card ⋯ menu and bottom sheets, the undo bar, the computer sidebar and reading pane, Admin tabs (Outlets, Runs, Users, Requests), E-reader paging (Newer / Older).

| Screen | Image | What changed | Open questions |
| --- | --- | --- | --- |
| Topic bar on phones | `png/Topic-bar-phone-light.png`, `png/Topic-bar-phone-dark.png` | Bar above the tabs: All plus the feed’s top-level topics, most items in the last 7 days first (no counts, Chris Dec 22); tapping filters the feed in place; then narrower topics with a back arrow | None |
| Fixing a wrong topic | `png/Wrong-topic-phone-light.png`, `png/Wrong-topic-phone-dark.png` | Wrong topic… in the card menu; sheet with current topic, search, likely topics, browse, None of these fit; Undo message above the bar | None |
| Same story from several outlets | `png/Story-groups-phone-light.png`, `png/Story-groups-phone-dark.png` | "Same story from N more outlets" fold under the newest card; opened list and the reader's newsletter on the story | Constitution VIII amendment (spec Assumptions) |
| On a computer, and the Admin switch | `png/Desktop-light.png`, `png/Desktop-dark.png` | Topic tabs under the feed header; filtered feed; Admin › Topics heavy/distilled switch (comparison only) | Which model ships (spec's open question) |
| E-reader | `png/E-reader-eink.png`, `png/E-reader-desktop-eink.png` | Bar above the Newer / Older buttons; same sheet and menu row; computer size with tabs and the Admin switch | None |

Status: final set (round 2, option A) approved by Chris with the spec (Dec 22 2026).
