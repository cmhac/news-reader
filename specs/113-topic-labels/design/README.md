# Spec 113 mockups: topic labels and story groups

Mockups page: https://claude.ai/artifact/DTSSmqfKxyxUHP2KDqk4MP

**How these were made (rule from issue #191):** every board is a screenshot of the current app on branch `113-topic-labels` (main at 9aae3b9), `pnpm dev:web` with demo data, `?demo=1&mode=light|dark|eink`. Only the new pieces are added to the live page: topic chips on cards, the Topics button, the Topics list, topic feed headers (back, topic path, narrower topics), the empty topic, the Wrong topic… menu row (outlined), the Wrong topic sheet, the changed card (outlined) with the existing undo bar, the story group fold, the Topics block in the computer sidebar, and the Admin › Topics tab. Headlines, topics, counts and outlet names are samples, not real data. Scripts: project files `design-113/shoot113.cjs` (screens), `design-113/boards113.py` and `design-113/render-boards.cjs` (boards). PNGs at 2x in `png/`.

Current screens checked: the feed and its header (Sources button), feed cards (news and newsletters, unread newsletters section), the card ⋯ menu and bottom sheets, the undo bar, the one-source feed's back button and empty state, the computer sidebar and newsletter reading pane, Admin tabs (Outlets, Runs, Users, Requests), E-reader paging.

| Screen | Image | What changed | Open questions |
| --- | --- | --- | --- |
| Topic chips and the Topics list on phones | `png/Chips-phone-light.png`, `png/Chips-phone-dark.png` | Up to two chips under each card's text; Topics button beside Sources; Topics list with 7-day counts, expandable, sport level counts | Chris has other UI ideas to share |
| Topic feeds on phones | `png/Topic-feed-phone-light.png`, `png/Topic-feed-phone-dark.png` | Back, topic name, item count, clickable topic path, narrower topics with counts, empty topic | None |
| Fixing a wrong topic | `png/Wrong-topic-phone-light.png`, `png/Wrong-topic-phone-dark.png` | Wrong topic… in the card menu; sheet with current topic, search, likely topics, browse, None of these fit; changed card plus Undo | None |
| Same story from several outlets | `png/Story-groups-phone-light.png`, `png/Story-groups-phone-dark.png` | "Same story from N more outlets" fold under the newest card; opened list of the other outlets' headlines and the reader's newsletter on the story | Constitution VIII amendment (see spec Assumptions) |
| On a computer, and the Admin switch | `png/Desktop-light.png`, `png/Desktop-dark.png` | Topics in the sidebar under Feed; topic feed with a newsletter open; Admin › Topics heavy/distilled switch (comparison only) | Which model ships (spec's open question) |
| E-reader | `png/E-reader-eink.png`, `png/E-reader-admin-eink.png` | Same pieces in e-reader styles. Only a subset is shown: the e-reader feed is paged and page one holds the unread newsletters | None |

Status: first round, waiting for Chris's review (Dec 22 2026).
