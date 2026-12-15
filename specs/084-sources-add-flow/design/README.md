# Spec 084 mockups: Sources shows followed outlets, with an Add new sources flow

Design canvas (all boards): https://claude.ai/artifact/JK4S3jdB3h8MbTcWvNHbfB
Generator: project files `design-084/gen084.py` (Kinds tokens, reuses the spec 062 generator). PNG exports at 2x in `png/`.

Five outlet names are dev's catalogue (Chicago Tribune, Los Angeles Times, Miami Herald, Tampa Bay Times, The Washington Post); the other outlets, counts and headlines are samples.

| Board | Images | What it shows |
| --- | --- | --- |
| Option A · Add page with Follow buttons | `png/A-phone-{light,dark,eink}.png`, `png/A-desktop-{light,dark,eink}.png` | Sources lists only followed outlets, each with a ⋯ menu (Open its stories, Stop following, then Undo). "Add new sources" opens a full page with search and a Follow button per outlet (Following when on; tap again to undo). Request an outlet at the end and in the no-match result. Empty state for a reader who follows nothing. Desktop: the add page opens beside Sources. |
| Option B · Sheet with checkboxes, Edit to remove | `png/B-phone-*.png`, `png/B-desktop-*.png` | Followed list with an Edit link; Edit shows a remove button per row (Undo after). "Add new sources" slides up a sheet (a right panel on desktop) with search and the same checkboxes as setup; Done returns to Sources with the new outlets in the list. |
| Option C · Discover with recent stories | `png/C-phone-*.png`, `png/C-desktop-*.png` | Swipe a followed row left to stop following (⋯ on desktop). "Add new sources" opens Discover: a card per outlet with its two newest headlines and Follow; "See recent stories" opens a preview of the outlet with a Follow button. Desktop: two-column card grid. |

Open questions: which option Chris picks (spec FR-012). Pending approval.
