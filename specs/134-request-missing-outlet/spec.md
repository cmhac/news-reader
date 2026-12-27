# Feature Specification: Request a missing outlet from Sources

**Feature Branch**: `134-request-missing-outlet`

**Created**: 2026-12-27

**Status**: Approved (by the coordinator, under Chris's Dec 27 delegation for that day's small fixes)

**UI impact**: minor

**Input**: User description: "The \"add a newsletter\" button is appearing on the outlets page. Shouldn't be. We should instead add a \"request a new outlet\"", then (same day, on the mockup): "Mockup looks good. And also in general in the sources page we should only show things pertinent to the tab we're on if a tab is selected. Ie we shouldn't see rejected newsletter senders on the outlets tab."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ask for an outlet from the Outlets list (Priority: P1)

A reader looking at their outlets in Sources does not see the one they want. At the end of the list is a way to request it, in place of the newsletter search.

**Why this priority**: This is the whole of the reported problem.

**Independent Test**: Open Sources, choose Outlets, use the box at the end of the list and send a request.

**Acceptance Scenarios**:

1. **Given** the Outlets filter is on, **When** the reader reaches the end of the list, **Then** they see the outlet request box and neither the newsletter search box nor the rejected senders row.
2. **Given** that box, **When** the reader chooses it, **Then** the existing request form opens, and its back arrow returns to Sources.
3. **Given** the Newsletters filter is on, **Then** nothing about outlets shows. **Given** Unread, **Then** only unread newsletters show.
4. **Given** the All filter is on, **Then** the newsletter box (when Gmail is connected) is followed by the outlet box.
5. **Given** a reader without Gmail, **When** All or Outlets is on, **Then** the outlet box shows.

---

### User Story 2 - Ask for an outlet after a search finds nothing (Priority: P2)

A reader searches Sources for an outlet by name and nothing matches. They can request it without typing the name again.

**Why this priority**: A failed search is the moment a reader learns an outlet is missing.

**Independent Test**: Search for a name that matches nothing and follow the box.

**Acceptance Scenarios**:

1. **Given** a search with no results, **Then** the outlet request box shows under "No sources match".
2. **Given** that box, **When** the reader chooses it, **Then** the request form opens with the searched name filled in.

### Edge Cases

- A reader who follows no outlets sees the box under the "You don't follow any outlets yet" message.
- A search that finds something shows no box.
- While newsletters are still loading or failed to load, the outlet box still shows.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: With a filter selected, Sources MUST show only what belongs to it, as in the table below. All shows everything.
- **FR-002**: With the All or Outlets filter on, Sources MUST show an outlet request box at the end of the list, styled like the newsletter box, reading "Missing an outlet?" and "Request a new outlet".
- **FR-003**: With All on, the newsletter box MUST come before the outlet box.
- **FR-004**: Unread lists unread newsletters only. It has no review banner and no rows for adding, requesting or rejected senders. It keeps the Gmail reconnect notice and the newsletter loading and error messages, since they explain a short or empty list.
- **FR-005**: The box MUST open the request form that exists today. No second request flow is built.
- **FR-006**: A search with no results MUST show the box and pass the searched text to the form as the outlet name. While searching, the filters are hidden and results cover every kind.
- **FR-007**: The box MUST show whether or not the reader has Gmail connected.
- **FR-008**: With the keyboard open, the text box that has focus MUST be wholly visible, also after moving from another box. This is fixed in the shared keyboard handling (spec 132), so it holds for every form.

| On the page | All | Newsletters | Outlets | Unread |
|---|---|---|---|---|
| Newsletters to review banner | yes | yes | no | no |
| Gmail reconnect notice, newsletter loading and error | yes | yes | no | yes |
| Outlet error | yes | no | yes | no |
| Missing a newsletter box | yes | yes | no | no |
| Missing an outlet box | yes | no | yes | no |
| Rejected senders or Review newsletters row | yes | yes | no | no |

The title, search, Add button and the filters themselves are above the filters' content and always show.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From the Outlets list, a reader reaches the request form in one tap.
- **SC-002**: No newsletter-only control shows with the Outlets filter on.

## Assumptions

- The request form and the Admin list of requests already work and are unchanged.
- The Add button beside search and the Discover screen are unchanged.
