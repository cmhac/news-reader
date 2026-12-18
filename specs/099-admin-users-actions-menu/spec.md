# Feature Specification: Admin users actions menu

**Feature Branch**: `099-admin-users-actions-menu`

**Created**: 2026-12-18

**Status**: Draft

**UI impact**: minor

**Input**: User description: "In the admin page, hide the user options (suspend, delete, etc) behind a drop-down like we use on the Sources page, and put Make admin last in the row." (Chris, Dec 18)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Account actions live in a menu (Priority: P1)

On the Admin Users tab, each account row shows its facts (email, dates, outlets, Gmail state) and a single ⋯ menu button, the same kind of menu the Sources page uses for each outlet. The account actions (Suspend or Unsuspend, Delete, Remove admin, Make admin) are inside that menu instead of a row of buttons under every account.

**Why this priority**: It is the whole request. The row of buttons crowds the screen, especially on a phone, and makes a destructive button easy to hit by accident.

**Independent Test**: Open Admin, then Users, as the owner. Each account that has any action shows one menu button and no action buttons. Opening the menu lists the actions.

**Acceptance Scenarios**:

1. **Given** the owner views a non-admin reader, **When** the page loads, **Then** the row shows no Make admin, Suspend or Delete button, only a menu button labelled for that account.
2. **Given** the menu is open, **When** the owner picks Suspend, **Then** the same confirmation sheet as today appears, and confirming suspends the account.
3. **Given** the menu is open, **When** the owner presses Escape or taps outside it, **Then** the menu closes and nothing changes.
4. **Given** an account with no available actions (the owner's own row, or any admin row for someone who is not the owner), **When** the page loads, **Then** the row shows no menu button.

---

### User Story 2 - Make admin comes last (Priority: P1)

In the menu, Make admin is the last item, after Suspend or Unsuspend and Delete. Remove admin, where it applies, is the only item for an admin account.

**Why this priority**: Chris asked for it: the most consequential role change should not sit first.

**Independent Test**: As the owner, open the menu on a non-admin reader and check the order is Suspend, Delete, Make admin.

**Acceptance Scenarios**:

1. **Given** the owner opens the menu on an active non-admin reader, **Then** the items read Suspend, Delete…, Make admin, in that order.
2. **Given** a suspended non-admin reader, **Then** the items read Unsuspend, Delete…, and no Make admin (as today).
3. **Given** a non-owner admin opens the menu on a non-admin reader, **Then** Make admin is absent (only the owner grants it, as today).

### Edge Cases

- A menu is open and the list reloads after another action: the menu closes.
- Only one menu is open at a time.
- The menu must stay inside the screen on a phone and be reachable by keyboard and screen reader, like the Sources menu.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Each account row on the Admin Users tab MUST show its actions in one drop-down menu, using the same menu control as the Sources page, and MUST NOT show action buttons in the row.
- **FR-002**: An account with no available actions MUST show no menu button.
- **FR-003**: Menu items MUST be Suspend or Unsuspend, Delete…, then Make admin, in that order; Remove admin is the sole item for an admin account the viewer may demote.
- **FR-004**: Which actions are offered to which viewer MUST NOT change (owner-only role changes, nobody modifies the owner, admins are not suspended or deleted from here).
- **FR-005**: Choosing an item MUST open the same confirmation sheet as today, with the same wording and typed confirmation for Delete.
- **FR-006**: The menu MUST work with touch, mouse and keyboard, close on Escape or an outside tap, and have a clear accessible name that includes the account's email.

### Key Entities

- **Account row**: one reader or admin on the Users tab, with its facts and, when any action is allowed, one actions menu.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With the menu closed, no account row shows more than one control.
- **SC-002**: Every action available today is still reachable in at most two taps.
- **SC-003**: Make admin is the last item in 100% of menus that offer it.
- **SC-004**: No change to who can do what: existing permission checks for the admin actions still pass.

## Assumptions

- "The drop-down we use on the Sources page" is the ⋯ action menu on outlet rows (More for outlet); the Users tab reuses it.
- No new screens, data or server changes; confirmation sheets are untouched.
- Spec 078's Users rules (owner-only roles, no changes to the owner or other admins' accounts by non-owners) still apply.
