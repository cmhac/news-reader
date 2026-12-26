# Implementation Plan: Followed, busy and common topics in the topic bar

**Branch**: `121-follow-topics-bar` | **Date**: 2026-12-26 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/121-follow-topics-bar/spec.md`

## Summary

The topic bar is put together from four groups: followed, busier than usual, common and main topics, at most 10 in all, with Edit topics as the last tab. One database function works out the automatic groups for the signed-in reader when the app opens the feed, and remembers which topics it picked so they stay for at least a day. A new table holds the topics a reader follows. The app joins the groups, so a follow shows at once and a tap changes nothing.

## Technical Context

**Language/Version**: TypeScript (React, Ionic), SQL and PL/pgSQL (Postgres 17 on Supabase)

**Primary Dependencies**: none new

**Storage**: Supabase Postgres. Three new tables (`bar_topics`, `followed_topics`, `topic_picks`), three new functions, one wider check on `reader_settings.onboarding_step`

**Testing**: pgTAP (rules and row-level security), Vitest, Playwright with axe, Snug

**Target Platform**: web, iOS, Android, desktop; light, dark and e-reader

**Project Type**: client app with a hosted database

**Performance Goals**: the bar's groups load in under 1 second at the size of the dev feed

**Constraints**: feed order unchanged and no use of what a reader opened (constitution VIII); no scheduled job; no AI beyond the existing labels

**Scale/Scope**: 48 specific and 17 main topics; about 4,000 items in 16 days, of which one reader sees about 1,400

## Constitution Check

Pass, before and after design.

- **I, II**: Spec approved by Chris on Dec 26 (labels only). Chris merges.
- **V**: Schemas change first, in this pull request; generated types are never edited by hand.
- **VI**: Tests first. Every migration ships with database tests.
- **VII**: Mockups approved with the spec. Visual review, copy review and recording before ready.
- **VIII**: Topics only filter the feed. The groups are counts of items, never of what the reader opened or read.
- **IX**: No secrets. No counts from a real reader's feed in the repository.

## Project Structure

### Documentation (this feature)

```text
specs/121-follow-topics-bar/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/topic-bar.md
└── tasks.md
```

### Source Code (repository root)

```text
packages/contracts/
├── data/short-topics.json              the 48 topics: id, name, codes, main topic, broader topic
├── schemas/{bar-topic,followed-topic,topic-pick,topic-pick-kind}.schema.json
└── schemas/reader-settings.schema.json setup has 6 steps
supabase/
├── migrations/20261226160000_follow_topics_bar.sql
└── tests/database/44_follow_topics_bar.test.sql
apps/client/src/
├── topics/shortTopics.ts               the list in the app: names, codes, main topic
├── topics/composeBar.ts                joins the four groups, at most 10 (pure)
├── topics/topicBarStore.ts             opens the bar, follows, reorders; one per app start
├── topics/useTopicBar.ts               the store for the feed, and which tab is marked
├── topics/TopicBar.tsx                 arrow on busy tabs, Edit topics last
├── topics/EditTopicsSheet.tsx          search, follow, unfollow, reorder, open
├── topics/FollowTopic.tsx              Follow beside the heading
├── data/topicsApi.ts, data/demoApi.ts  new calls, and sample data for them
├── data/feedApi.ts, topics/entryTopics.ts  a topic can cover several codes
├── pages/Feed.tsx                      wires the above
└── pages/Setup.tsx, pages/setup/StepTopics.tsx, SetupFrame.tsx   step 3 of 6
```

**Structure Decision**: the existing client, contract and database folders. No new package or service.

## Dependency

The heading that names the open topic is built in `120-topic-name-in-feed-heading` (PR 229). This branch merges that branch once its code is pushed and adds Follow to it. It does not write its own version. PR 229 merges first.

## Complexity Tracking

No violations.
