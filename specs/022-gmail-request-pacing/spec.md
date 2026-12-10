# Feature Specification: Gmail request pacing

**Feature Branch**: `022-gmail-request-pacing`

**Created**: 2026-12-10

**Status**: Draft

**UI impact**: none

**Input**: User description: "Pace the Gmail newsletter worker so it stays under Gmail's per-user quota instead of hitting it. On dev (Dec 9-10, 2026) every run fetched about 100 full messages in 15 to 20 seconds and then got HTTP 403. Gmail's documented per-user limit is 6,000 quota units per minute; a full message fetch costs 60 units, so about 100 full fetches a minute is the ceiling. Spec 019 made a rate-limit answer stop the reader for the run with progress kept, with no pacing. Chris decided (Dec 9, 8:37 PM ET) to add pacing as its own spec. Wanted: the worker spends quota no faster than a configurable per-minute budget, counting the real cost of every kind of request, so a run keeps reading for its whole time budget; the per-reader message cap is reconsidered so one run can import a meaningful backlog; the budget applies per Gmail user; logs report time spent waiting. Out of scope: header-first fetching, paying for Google's higher tier."

## Clarifications

### Session 2026-12-10

- Q: How many emails should one run be allowed to read, once paced? → A: Keep the per-run cap at 150 (Chris). Pacing removes the refusals; a backlog still imports 150 emails per run.
- Q: If Gmail still refuses for rate limits despite pacing, what should the worker do? → A: Wait about one minute once, then continue the same run; stop the reader (progress kept) only on a second refusal (Chris).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A backlog import keeps going instead of hitting the wall (Priority: P1)

When a reader has a backlog (for example the first 30-day import of Chris's inbox, an estimated 1,000 to 1,500 emails), each run reads its full share of 150 emails at a speed Gmail allows, instead of reading about 100 emails in 15 seconds and being refused.

**Why this priority**: today the import of Chris's Gmail never gets past the first 100 emails of a run. This is the reason for the feature.

**Independent Test**: With a faked Gmail, a fake clock and a budget of 6,000 units, simulate a backlog of 300 emails; check that within any rolling 60 seconds the worker never spends more than the budget, that it handles all 150 emails the run is allowed in the same run, and that it never receives a rate-limit answer from the fake (which refuses above 6,000 units a minute).

**Acceptance Scenarios**:

1. **Given** a budget of 5,000 units a minute and a backlog of 300 emails, **When** a run starts, **Then** quota spent in any rolling 60-second window never exceeds 5,000 units, counting every request at its published cost.
2. **Given** the same backlog, **When** the run reaches its 150-email cap or its time budget, **Then** the reader stops cleanly as "capped", saves its position after the last handled email, and the next run continues from there (as spec 016 already does for a capped run).
3. **Given** the default settings, **When** a backlog run completes, **Then** it has handled 150 emails (versus about 100 today, then a refusal) in about 2 minutes.

---

### User Story 2 - Day-to-day runs are not noticeably slower (Priority: P2)

A normal run, with a few new emails since the last run, finishes about as fast as it does today, because pacing only slows the worker down when it is close to the budget.

**Why this priority**: pacing must not tax the common case.

**Independent Test**: With a fake clock, a run over 20 new emails spends no time waiting.

**Acceptance Scenarios**:

1. **Given** 20 new emails (about 1,300 units in total), **When** a run handles them, **Then** the worker waits 0 seconds for pacing.

---

### User Story 3 - Waiting is visible in the logs (Priority: P3)

The per-reader log line says how much quota the reader spent and how long it waited for pacing, so a slow run can be told apart from a stuck one.

**Why this priority**: helps diagnose, but the import works without it.

**Independent Test**: A paced run's log line includes units spent and seconds waited.

**Acceptance Scenarios**:

1. **Given** a run that waited 42 seconds in total, **When** the reader finishes, **Then** its log line includes `units=<n>` and `waited=42s` (rounded to whole seconds).

### Edge Cases

- A single request costs more than what is left in the current minute: the worker waits until the oldest spending in the window has aged out enough to fit it, not a full minute.
- Waiting would run past the run's time budget: the worker does not start the wait; it stops the reader as "capped" with progress kept.
- Gmail still answers with a rate-limit refusal despite pacing (another app using the same user's quota, or Google lowering the limit): the worker waits about one minute, then continues the same run; a second rate-limit refusal in the same run stops the reader with progress kept, and the log gives Google's reason both times.
- The one-minute wait after a refusal would end after the run's time budget: the reader stops with progress kept instead of waiting.
- Several readers in one run: each Gmail user has their own budget; one reader's spending does not slow another.
- Attachments (images) cost quota too and count against the same budget.
- The budget is set higher than Google's limit by mistake: it is rejected as a bad setting (range check), not silently used.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The worker MUST count the quota cost of every Gmail request it makes for a reader, using Google's published unit costs: profile 1, history list 2, message list 5, full message fetch 60, attachment fetch 20.
- **FR-002**: The worker MUST NOT let a reader's spending in any rolling 60-second window exceed the configured budget. Before a request that would exceed it, the worker waits only as long as needed for the request to fit.
- **FR-003**: The budget MUST be configurable per deployment, default 5,000 units a minute, allowed range 100 to 6,000 (Google's documented per-user limit).
- **FR-004**: The budget MUST apply to each Gmail user separately.
- **FR-005**: If waiting for pacing would end after the run's time budget, the worker MUST stop the reader as capped, with its position saved after the last handled email, instead of waiting.
- **FR-006**: The per-reader message cap per run stays at its current default of 150 and remains a setting.
- **FR-007**: On the first rate-limit refusal of a run for a reader (429, or 403 with reason `userRateLimitExceeded` or `rateLimitExceeded`), the worker MUST log Google's reason, wait 60 seconds (or Google's Retry-After, if longer), and retry the same request once. A second rate-limit refusal for that reader in the run MUST stop the reader as spec 019 decided (progress kept, reason logged). `dailyLimitExceeded`, 5xx and network failures keep spec 019's behaviour (stop, no wait). If the wait would end after the run's time budget, the reader stops instead.
- **FR-008**: The per-reader log line MUST include the quota units spent and the seconds waited for pacing in the run.
- **FR-009**: A run with spending well under the budget MUST NOT wait at all.
- **FR-010**: All pacing behaviour MUST be tested with a fake clock and faked Gmail answers; no test calls Google or really sleeps.
- **FR-011**: Behaviour from specs 016 and 019 that pacing does not touch (positions, skips, revoked grants, error details) MUST stay as it is.

### Key Entities

- **Quota budget**: the most quota units one reader may spend in any rolling 60 seconds. A setting.
- **Spending record**: for one reader in one run, when each request was made and what it cost. Kept in memory for the run only.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On dev, after this ships, runs over Chris's backlog stop getting rate-limit refusals from Gmail (0 rate-limit stops across 3 consecutive backlog runs).
- **SC-002**: A backlog run handles its full 150 emails, versus about 100 today before a refusal.
- **SC-003**: Chris's estimated 1,000 to 1,500 email first import finishes within 10 runs (about 100 minutes).
- **SC-004**: A normal run with up to 20 new emails takes no longer than it does today (0 seconds waited).

## Assumptions

- Google's per-user limit (6,000 units per minute) and costs (60 per full message fetch, 20 per attachment, 5 per list, 2 per history list, 1 per profile) are as published on Google's Gmail quota page as of Dec 10, 2026. If Google changes them, the costs are a code change and the budget is a setting.
- Only this worker uses Chris's Gmail quota in this Google Cloud project. If another part of the app uses the same project and user later, the budget needs revisiting.
- The run time budget stays 480 seconds, the per-run cap stays 150, and the job runs every 10 minutes. 150 full fetches cost 9,000 units, so a paced backlog run takes about 2 minutes at the default budget.
- Header-first fetching (cheaper checks before a full fetch) is a possible later spec and is out of scope here, as is paying for Google's higher tier (which, per Google's docs, does not automatically raise the per-user limit).
- No contract or migration changes; spending is tracked in memory per run.
