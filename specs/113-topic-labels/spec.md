# Feature Specification: Topic labels and story groups for news and newsletters

**Feature Branch**: `113-topic-labels`

**Created**: 2026-12-22

**Status**: Draft

**UI impact**: significant

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Topic labels for news and newsletters. Every news item and every newsletter (labelled per section, rolled up to the issue) gets hierarchical topic labels from the IPTC Media Topics tree plus a few reader groups the tree lacks, with an optional second topic, and facets for sports level and region. Labels are produced in near real time by a local model on our own infrastructure: no LLM or third-party API at runtime. Two candidate models exist ('heavy' and 'distilled'); which one ships is an explicit open question: both run on dev side by side and an admin-only switch picks which one the app shows, so Chris can compare recordings of his and Hannah's real data and then choose. Reader UX: topic chips on feed cards, a topic feed with a breadcrumb, a Topics list, and a Wrong topic action." (Reader UX later changed by Chris to a topic bar; see Clarifications.) (Chris, Dec 22: "design the spec without choosing heavy or distilled. Leave that an open question. Instead, design the whole rest of the feature including UX design and mockups, for me to review. Once [approved], build the feature. Run both heavy and distilled in dev on my data, and show me via screen recordings what it looks like powered by distilled and heavy … also use Hannah's data." Builds on the Wave 5 topic spike, Dec 19–20, Notion card "Spike: hierarchical topic classification".)

## Clarifications

### Session 2026-12-22

- Q: Should this feature also group the same story from several outlets? → A: Yes, include story grouping (Chris, decision card, Dec 22). Added User Story 7, FR-025 to FR-031, SC-008, and the constitution note below.
- Q: How should readers see and use topics in the feed? → A: Option A from the round 2 mockups: a topic bar above the bottom tabs that filters the feed in place, with narrower topics after a tap; no chips on cards and no Topics page (Chris, decision card, Dec 22). User Stories 1 to 3 and FR-015 to FR-017 rewritten.
- Q: Should the topic bar's tabs show item counts? → A: No; drop the counts from the bar (Chris, Dec 22, after the real-data recordings). Tabs keep their order by item count; the feed header line still names the topic and its count.
- Q: Which model ships, heavy or distilled? → A: Distilled for now (Chris, Dec 22); issue #214 tracks a later move to heavy.

## Model choice (was the open question; decided Dec 22)

**Which model labels topics in production: heavy or distilled?** Chris decides after watching the comparison recordings (User Story 6). Everything else in this spec works the same with either model. What is known from the Dec 20 spike:

| | Heavy (four text encoders) | Distilled (one small encoder) |
| --- | --- | --- |
| News, scored against Chris's 200 reviewed items (hierarchical F1 / top level / second level) | 0.70 / 0.81 / 0.69 | 0.69 / 0.81 / 0.68 |
| Newsletter sections Chris marked wrong before the fixes (about 20) / right (about 40) | 0.71 / 0.54 | 0.64 / 0.55 |
| Time per item on a 2-CPU Render cron (measured Dec 20) | about 1.3–1.4 s | about 0.06 s |
| Memory at peak (measured) | about 3.8 GB (needs the 4 GB plan or larger) | about 0.7 GB (fits the 2 GB plan) |
| Estimated cost per environment, 5–10 readers / 100 readers | about $14–15 / $22 a month | about $4 / $4 a month |

**Decided (Chris, Dec 22 2026, after the real-data comparison recordings): ship distilled.** The worker runs the distilled model only; the code keeps both models so a later switch is a setting change. Issue [#214](https://github.com/cmhac/news-reader/issues/214) tracks whether to move to heavy later. Comparison on a local copy of dev data (two readers): the models gave the same top-level topic to 95% of 1,821 news items and 85% of 136 newsletters, and made 92 (heavy) vs 90 (distilled) story groups.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See the topics in my feed and filter by one (Priority: P1)

On phones, a topic bar sits just above the bottom tabs on the Feed screen. It lists the topics in the reader's feed right now (items from the last 7 days that the reader can see), top-level topics only, most items first (no counts on the tabs), after an "All" tab that is selected by default. Tapping a topic filters the feed in place to items on that topic or anything under it, in the usual feed order. Feed cards do not change: no labels are drawn on cards, and there is no separate Topics page or button.

**Why this priority**: This is how readers use the labels (Chris, Dec 22: "a secondary bar that shows different topics currently in that user's feed as their own nav row").

**Independent Test**: With labels stored for a handful of news items and newsletters, open the feed, see the bar with the expected topics, tap one and see only its items, tap All and see everything again.

**Acceptance Scenarios**:

1. **Given** labelled items from the last 7 days, **When** the reader opens the feed, **Then** the bar shows All, then each top-level topic with at least one item, ordered by item count, with no counts shown.
2. **Given** the bar, **When** the reader taps a topic, **Then** the feed shows only items whose main or second topic is that topic or under it, newest first by the same rules as the main feed, and the header line names the topic and its count.
3. **Given** a filtered feed, **When** the reader taps All, **Then** the full feed returns at the reader's previous place.
4. **Given** an item that is not labelled yet, or has no confident topic, **When** the reader looks at All, **Then** it shows as usual; it appears under no topic.
5. **Given** a newsletter issue whose sections carry several topics, **When** the reader taps one of those topics, **Then** the issue is listed, and opening it from there opens at the first section on that topic.

---

### User Story 2 - Narrow a topic down (Priority: P1)

After a topic is picked, the bar swaps to that topic's narrower topics that have items ("All Sport", "Football", "Basketball", "Hockey"), with a back arrow at the start. Tapping a narrower topic narrows the feed; the back arrow returns to the full list of topics. Sports levels (pro, college, high school) and regions narrow the same way where they apply.

**Why this priority**: Moving between levels is what a hierarchy is for; Chris asked for labels like "technology > AI > AI safety".

**Independent Test**: Tap Sport, see the bar show All Sport, Football, Basketball; tap Football and see only football; tap back and see the full bar.

**Acceptance Scenarios**:

1. **Given** the reader taps a topic with narrower topics that have items, **When** the feed filters, **Then** the bar shows the back arrow, "All <topic>" (selected), and the narrower topics (no counts).
2. **Given** a narrower topic is picked, **When** the reader taps it again or taps "All <topic>", **Then** the feed widens back to the whole topic.
3. **Given** a topic with no narrower topics that have items, **When** it is picked, **Then** the bar keeps the top-level list with that topic selected.

---

### User Story 3 - The same bar on computers and e-readers (Priority: P2)

On a computer the topic bar sits under the feed's header as a row of tabs, with the same behaviour; the sidebar does not change. On an e-reader the bar sits above the Newer / Older page buttons, in e-reader styles, and filtering starts again at page 1.

**Why this priority**: Every screen size must work (constitution VII), but phones are where Chris asked for it.

**Independent Test**: Open the feed at computer width and on an e-reader, pick a topic, see the feed filter.

**Acceptance Scenarios**:

1. **Given** a computer-width window, **When** the reader opens the feed, **Then** the topic tabs show under the header and behave as on phones.
2. **Given** e-reader mode, **When** the reader picks a topic, **Then** the feed filters and shows page 1.

---

### User Story 4 - Say a topic is wrong (Priority: P2)

When a label is wrong, the reader opens the card's ⋯ menu (or the newsletter's ⋯ menu while reading) and chooses **Wrong topic…**. A sheet shows the item's current topics and lets them pick the right one from a search of topic names or from the tree, or say "None of these fit". The correction is stored and, for that reader, replaces the label on that item at once. Corrections on news items are gathered for the next offline retraining; corrections on newsletters only change that reader's own labels and are never used to train a shared model (Chris, Dec 22, after checking Google's Workspace user data policy). No correction changes any other reader's labels directly.

**Why this priority**: The labels will make mistakes; a cheap way to report them gives the data to improve the model later. It is not needed to use the labels.

**Independent Test**: Mark a news item's topic wrong, pick the right topic, see the item move to that topic in the bar's filters for this reader only, and find the correction recorded for retraining.

**Acceptance Scenarios**:

1. **Given** any labelled card, **When** the reader chooses Wrong topic… and picks another topic, **Then** the card shows the picked topic for that reader from then on, and the correction is recorded with the item, the old labels, the new topic and the model that made the old labels.
2. **Given** the sheet, **When** the reader chooses "None of these fit", **Then** the item is under no topic for that reader and the correction is recorded.
3. **Given** a news item another reader corrected, **When** this reader sees it, **Then** they still see the model's labels.

---

### User Story 5 - Labels arrive in near real time, run by us (Priority: P1)

New news items and newsletters are labelled within one worker run (the workers run every 10 minutes) of arriving, by a model that runs on the project's own infrastructure. No item text, and above all no newsletter text, is sent to an LLM or any outside service to be labelled. A newsletter is split into its sections (headings, rules, numbered items, bold leads), each section is labelled, and the issue's topics are worked out from its sections. Items that arrived before the feature are labelled once when it is first deployed, for the last 30 days.

**Why this priority**: Chris's requirements from the spike: labels must be near real time, and there must be no ongoing LLM use.

**Independent Test**: Add a new news item and a new newsletter on dev, wait for the next worker run, and see both labelled; check the run's record shows no outside calls.

**Acceptance Scenarios**:

1. **Given** a new item stored before a worker run starts, **When** that run finishes, **Then** the item has labels (or a recorded "no confident topic").
2. **Given** a newsletter, **When** it is labelled, **Then** each of its sections gets labels and the issue gets at most two topics rolled up from them.
3. **Given** the labelling step fails for an item, **When** the run ends, **Then** the item is retried on the next run, the failure is recorded like other worker failures, and the rest of the feed is unaffected.
4. **Given** a reader disconnects Gmail, rejects a sender or deletes their account, **When** their newsletters are deleted, **Then** those newsletters' labels and section labels are deleted with them.

---

### User Story 6 - Compare heavy and distilled on real data before choosing (Priority: P1, build-time only)

While this feature is being built and reviewed, both candidate models label everything on dev, and the labels of each are stored separately. An administrator can switch, in Admin, which model's labels the app shows to everyone on dev. Chris watches screen recordings of his own feed and Hannah's, each shown with heavy and with distilled labels (four recordings), and picks the model. After the choice, only that model runs, the other's labels are removed, and the switch goes away. (Done Dec 22: Chris chose distilled; the Admin switch was removed in this same pull request. The shown model stays a one-row database setting, default distilled, that an administrator can change by hand if issue #214 ever moves to heavy.)

**Why this priority**: Chris will decide the open question from this comparison.

**Independent Test**: On dev, set the switch to heavy, see the topic bar's topics and the header counts, set it to distilled, see the other model's.

**Acceptance Scenarios**:

1. **Given** both models have labelled dev, **When** an administrator changes the switch, **Then** every screen with topics shows the chosen model's labels on the next load, for all dev readers.
2. **Given** a reader who is not an administrator, **When** they open Admin, **Then** they cannot see or change the switch (as for every other Admin page).
3. **Given** Chris has chosen, **When** the follow-up change ships, **Then** only the chosen model runs and the switch is gone.

### User Story 7 - See one story once, with the other outlets folded under it (Priority: P2)

When several outlets run the same story within 48 hours, the feed shows one card for it and folds the others underneath ("Same story from 3 more outlets"). Opening the fold lists each other outlet's headline and time; each opens its own article. If any of the reader's newsletters has a section on the same story, the fold names it. A reader who thinks a group is wrong picks "Not the same story" from the card's ⋯ menu, and the items show separately again for them.

**Why this priority**: Chris's original goal for the spike was grouping similar items; it removes repeats from a busy news feed. It depends on the same text model as the labels.

**Independent Test**: Seed three news items from three outlets about one event within a day; the feed shows one card with "Same story from 2 more outlets", and opening it lists the other two.

**Acceptance Scenarios**:

1. **Given** items from different outlets judged to be the same story within 48 hours, **When** the feed loads, **Then** one card shows, placed where its newest item sorts, with the others folded under it.
2. **Given** a folded group, **When** the reader opens the fold, **Then** each other item shows outlet, time and headline, and opens its own article.
3. **Given** one of the reader's newsletter sections is on the same story, **When** the fold is open, **Then** it names that newsletter and section, for that reader only.
4. **Given** a wrong group, **When** the reader picks Not the same story, **Then** its items show as separate cards for that reader and the fix is recorded for tuning.
5. **Given** a one-source feed or Saved, **When** the reader opens it, **Then** items are not folded there (folding is only in the main feed).

### Edge Cases

- Two items from the same outlet about one story (an update and a follow-up): not grouped; grouping is across outlets only.
- A story that keeps going past 48 hours: a new group starts; groups never chain beyond 48 hours from their first item.
- A reader who follows only one of the outlets in a group: they see only the items they would see anyway; a group of one shows as a normal card.

- An item in a language other than English: labelled like any other; if no topic is confident, it is under no topic.
- A very short item (a headline with no description, or a one-line newsletter section): labelled from what there is; sections under about 30 words are merged with a neighbour before labelling.
- A newsletter that is one long essay: one section; its topics are the issue's topics.
- A digest whose sections cover many topics: the issue is listed under every topic its sections carry, and counts it once per topic.
- A topic name the IPTC tree words awkwardly: shown by its short reader name from the project's name list.
- The reader is filtered to a topic when its last item ages out of the 7 days: the filter stays until they change it, the bar still shows the topic, and the header line says 0 items.
- The model is replaced or retrained: new labels carry the new model version; items keep their old labels until relabelled, and corrections keep the version they corrected.
- The labelling worker is down: new items are under no topic until it catches up; nothing else in the app waits on it.
- A reader's correction on a newsletter section: applies to that section and the issue's rolled-up topics for that reader.

## Requirements *(mandatory)*

### Functional Requirements

**Topics and labels**

- **FR-001**: The system MUST use the IPTC Media Topics tree (CC BY 4.0, attribution shown in the app's credits/privacy page) as the topic tree, with project changes recorded in one versioned list: Fashion moved under Lifestyle and leisure, and two reader groups added under Lifestyle: Gifts and shopping, and Things to do.
- **FR-002**: Every topic MUST have a short reader name (from that list; IPTC's own name when it is already short) used everywhere topics are shown.
- **FR-003**: Each news item MUST get a main topic path (from the top level down to the deepest level the model is confident about) and at most one second topic path, or a recorded "no confident topic".
- **FR-004**: Each newsletter MUST be split into sections, each section labelled as in FR-003, and the issue MUST get at most two topics rolled up from its sections by total weight.
- **FR-005**: Sports items MUST carry a sports level facet (high school, college, professional) and items MAY carry a region facet from a fixed list, both found from the item's own text; facets can narrow a topic in the bar and are not topics.
- **FR-006**: Labels MUST record the model and model version that made them, and when.

**Labelling**

- **FR-007**: New items MUST be labelled by the end of the first worker run that starts after they are stored (workers run every 10 minutes).
- **FR-008**: Labelling MUST run entirely on the project's own infrastructure; no item text MAY be sent to an LLM or any third-party service at runtime.
- **FR-009**: On first deployment, items from the last 30 days MUST be labelled once.
- **FR-010**: An item whose labelling fails MUST be retried on the next run and recorded like other worker failures; failures MUST NOT block any other worker or screen.
- **FR-011**: The model files MUST be kept in private storage and never in the repository (they were trained partly from readers' newsletter sections); the repository holds the code, tests with fixtures, and the expected model versions.

**Privacy**

- **FR-012**: Newsletter labels, section labels and corrections on newsletters MUST be readable only by the reader who owns the newsletter, and MUST be deleted when the newsletter is deleted (Gmail disconnect, sender rejected, account deleted, or a saved newsletter unsaved under spec 100's rules).
- **FR-013**: News labels are shared by all readers; a reader's correction on a news item MUST be visible only to that reader.
- **FR-014**: Topic labels MUST NOT change feed order or decide what the main feed shows (constitution VIII); the topic bar is a filter using the main feed's order.

**Reader screens**

- **FR-015**: Feed cards MUST NOT show topic labels; there MUST be no separate Topics page or Topics button. Topics appear only in the topic bar (User Stories 1 to 3).
- **FR-016**: The Feed screen MUST show a topic bar (above the bottom tabs on phones, under the feed header on computers, above the page buttons on e-readers) listing All plus the top-level topics with items in the reader's feed from the last 7 days, ordered by item count, with no counts on the tabs; picking one MUST filter the feed in place without changing its order.
- **FR-017**: Picking a topic with narrower topics that have items MUST swap the bar to a back control, "All <topic>" and those narrower topics (no counts); sports level and region facets narrow the same way.
- **FR-018**: Each card's ⋯ menu and the newsletter reading view's ⋯ menu MUST offer Wrong topic…, which lets the reader pick the right topic (search or tree) or "None of these fit", applies it for that reader at once, and records the correction (User Story 4).
- **FR-019**: Opening a newsletter while the feed is filtered to a topic MUST open it at the first section carrying that topic.
- **FR-020**: The topic bar, the Wrong topic sheet and story groups MUST work in light, dark and e-ink modes, on phones, tablets and computers, and with the reader's font size.

**Model comparison (build-time)**

- **FR-021**: During the comparison, both candidate models MUST label dev, with their labels kept apart by model.
- **FR-022**: A setting, changeable only by administrators, MUST pick which model's labels every reader sees (default distilled). During the comparison it was a switch in Admin; after Chris chose distilled (Dec 22) the Admin switch was removed and the setting is changed by hand only.
- **FR-023**: The comparison MUST produce four screen recordings for Chris: his data and Hannah's data, each with heavy and with distilled labels. Recordings of real data MUST NOT be committed, attached to issues or pull requests, or shown in public; real mail text and sender names MUST stay out of the repository.
- **FR-024**: Production MUST NOT run either model until Chris has chosen; after the choice, only the chosen model runs and the comparison setting is removed.

**Story groups**

- **FR-025**: News items from different outlets MUST be grouped as the same story when the model judges them the same story (the spike's similarity cut-off, about 0.92, tuned on Chris's reviewed pairs) and they were published within 48 hours of the group's first item.
- **FR-026**: In the main feed, a group MUST show as one card (the group's newest item the reader can see), at that item's usual sort position, with the other items folded under a "Same story from N more outlets" control; groups MUST NOT change any item's sort time.
- **FR-027**: Opening the fold MUST list each other item's outlet, time and headline, each opening its own article like any feed card.
- **FR-028**: A reader's newsletter sections on the same story MUST be named in the fold for that reader only; newsletters are never folded into a news card and stay in the feed as they are.
- **FR-029**: Each card in a group MUST offer Not the same story in its ⋯ menu; it splits that item out for that reader at once and records the fix.
- **FR-030**: Folding MUST apply only to the main feed (also when it is filtered to a topic); one-source feeds, Saved and collections show every item.
- **FR-031**: Story groups MUST be made by the same model and run as the labels (no outside calls), and the model setting (FR-022) MUST also pick which model's groups are shown.

### Key Entities

- **Topic**: a node of the topic tree: code, IPTC name, short reader name, parent, level; plus the project's two added reader groups. Versioned with the tree.
- **Item topic label**: for a news item or a newsletter issue: main topic path, optional second topic path, facets, model and version, time. News labels are shared; newsletter labels belong to the newsletter's reader.
- **Section topic label**: for one section of a newsletter: the section's place in the issue, its topic path(s) and weight; belongs to the newsletter's reader.
- **Topic correction**: one reader's fix to one item's (or section's) labels: old labels, picked topic or "none fit", model version corrected, time; belongs to the reader.
- **Story group**: a set of news items from different outlets on one story: its first item's time, its items, model and version. Shared by all readers.
- **Story group fix**: one reader's Not the same story on one item in a group; belongs to the reader.
- **Topic model setting**: which model's labels and story groups the app shows (comparison period only).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 95% of new items have labels within 10 minutes of being stored, and 99% within 20 minutes.
- **SC-002**: On Chris's 200 reviewed news items, the shipped model scores at least 0.80 at the top level, 0.65 at the second level and 0.50 on the full path (hierarchical F1), the bar Chris set on Dec 20.
- **SC-003**: At least 80% of items in Chris's and Hannah's feeds fall under at least one topic in the bar (the rest have no confident topic).
- **SC-004**: A reader can filter the feed to any top-level topic in one tap and to a narrower topic in two.
- **SC-005**: No item text leaves the project's infrastructure for labelling (zero outside calls in labelling runs).
- **SC-006**: The added monthly hosting cost per environment stays within the estimate for the chosen model (about $4 for distilled, about $15 for heavy at 5–10 readers).
- **SC-007**: Chris receives the four comparison recordings and makes the model choice from them.
- **SC-008**: At least 90% of story groups shown in Chris's and Hannah's feeds during the comparison are the same story when Chris checks a sample of 30 (the spike measured 15 of 15 at the cut-off).

## Assumptions

- The Dec 20 spike's models, synthetic training text and evaluation sets are the starting point; their weights move to private storage like the newsletter classifier bundle (spec 095).
- Labels are computed by a new step in the workers that already run every 10 minutes on Render; its plan size depends on the model chosen.
- The bar's order (by item count) covers the last 7 days of the reader's feed; a picked topic filters everything the reader can see.
- Story grouping is part of this feature (Chris, Dec 22). **Constitution note for Chris:** principle VIII says no AI decides the feed. Folding a story group does not change order, but a model decides which cards are folded, so this likely needs a small VIII amendment (proposed wording: "a model may fold several outlets' cards on the same story into one card; it never changes order or hides an item the reader cannot open from the fold"). The amendment goes in this feature's pull request only if Chris approves it.
- Grouping "related" stories (same topic, different event) is not part of this feature; the spike found similarity alone cannot separate them.
- Following, muting or getting alerts for topics is not part of this feature.
- Showing labels inside a newsletter's reading view (per section) is not part of this feature; the reading view only gains Wrong topic… in its ⋯ menu.
- The IPTC tree is used in English only.
- Hannah's data is used for the comparison recordings with Chris's OK (given Dec 19 for the spike and Dec 22 for this feature); the recordings show her data without signing in as her and without changing what she sees in the app.
