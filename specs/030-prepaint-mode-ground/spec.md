# Feature Specification: Pre-paint display mode ground

**Feature Branch**: `030-prepaint-mode-ground`

**Created**: 2026-12-10

**Status**: Approved by the coordinator, Dec 10, 2026 (UI-phase mandate from Chris, Dec 9)

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Pre-paint display mode ground (small client fix). When the web client loads or reloads, the page ground shows before the app applies the reader's display mode. Today the pre-app ground follows the device colour scheme only, so a reader who chose Dark or E-ink on a light-scheme device (or Light on a dark-scheme device), or a page opened with ?mode=, sees a flash of the wrong ground on every load. Decide the mode before first paint the same way the app does and set the ground and mode to match. Never throw when storage is blocked, keep the no-script fallback, change nothing once the app has applied its mode. No new settings, no data or contract change."

## Background

Found in visual QA of spec 025 (Dec 10): the dark and e-ink recordings showed one light frame on every reload. The page's pre-app ground (added by spec 026 to stop a white flash) follows only the device's colour scheme, while the app itself follows the address's mode first, then the mode the reader chose on this device (remembered by spec 024), then the device scheme.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The chosen mode shows from the first frame (Priority: P1)

A reader who chose Dark or E-ink in Settings opens or reloads the app on a device set to a light scheme. The very first thing they see is the ground of their chosen mode (true black for Dark, white for E-ink), with no flash of the light ground. The same holds for a reader who chose Light on a dark-scheme device.

**Why this priority**: It is the whole feature. A flash of a bright ground in a dark room, or a full grey repaint on an e-ink screen, is the problem being fixed.

**Independent Test**: Remember a mode on the device, load any screen, and check the page's ground and mode before the app has started.

**Acceptance Scenarios**:

1. **Given** the reader chose Dark and the device scheme is light, **When** any screen loads or reloads, **Then** the ground is true black from the first frame and the page is already in Dark mode before the app starts.
2. **Given** the reader chose E-ink, **When** a screen loads, **Then** the ground is white and the page is already in E-ink mode before the app starts.
3. **Given** the reader chose Light and the device scheme is dark, **When** a screen loads, **Then** the ground is the light ground from the first frame.
4. **Given** the reader chose "Match device" (or has never chosen), **When** a screen loads, **Then** the ground follows the device scheme exactly as it does today.

---

### User Story 2 - An address mode wins before paint too (Priority: P2)

A screen opened with a mode in its address (used by gates, recordings and shared links) shows that mode's ground from the first frame, whatever the reader chose or the device scheme.

**Why this priority**: The address mode already wins once the app starts; the pre-app ground must agree, or recordings and checks show a false flash.

**Independent Test**: Open a screen with a dark or e-ink address mode on a light-scheme device with no remembered mode, and check the ground before the app starts.

**Acceptance Scenarios**:

1. **Given** the address asks for E-ink and the reader chose Dark, **When** the screen loads, **Then** the ground and mode are E-ink before the app starts.
2. **Given** the address asks for an unknown mode, **When** the screen loads, **Then** it is ignored and the remembered mode (or device scheme) applies, as in the app.

### Edge Cases

- The browser refuses storage (some private modes throw on access): the page falls back to the device scheme and nothing breaks.
- The remembered value is not a known mode: it is ignored, as the app ignores it.
- Scripts are off: the existing device-scheme ground still applies.
- Once the app starts, it applies the same mode, so nothing visibly changes; when the reader later changes mode in Settings, the app's change wins as today.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Before the first paint of every screen, the page MUST choose the mode the same way the app does: a known mode in the address first, then the mode remembered on this device (Light, Dark or E-ink), then the device scheme for "Match device" or no choice.
- **FR-002**: For a chosen Light, Dark or E-ink mode, the page MUST show that mode's ground (light #F1F2EE, Dark #000000, E-ink #FFFFFF, the design system's ground colours) and mark the page with that mode, the same way the app marks it.
- **FR-003**: When no mode is chosen and the address names none, the page MUST keep today's behaviour: the ground follows the device scheme and the page is not marked with a mode.
- **FR-004**: Unknown address or remembered values MUST be ignored, exactly as the app ignores them.
- **FR-005**: The pre-paint step MUST NOT fail or stop the app from loading when storage is refused or anything else goes wrong; it falls back to FR-003.
- **FR-006**: The page MUST still show the device-scheme ground when scripts do not run.
- **FR-007**: After the app starts, its own mode handling MUST stay in charge; the pre-paint step runs once and changes nothing later.
- **FR-008**: The pre-paint rules and the app's rules MUST be kept from drifting apart: an automated check fails if the two pick different modes for the same address, remembered value and device scheme.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In all 8 combinations of remembered mode (none, Light, Dark, E-ink) and device scheme (light, dark), and with each address mode, the ground before the app starts matches the ground after it starts; zero frames of the wrong ground in recordings of reloads in dark and e-ink.
- **SC-002**: With storage refused, every screen still loads, with the device-scheme ground.
- **SC-003**: No change in how long a screen takes to show its first content (the step adds no network request and no visible delay).

## Assumptions

- The remembered mode is the one spec 024 stores on the device when the reader picks a display mode; its key and values do not change here.
- The address mode rules and mode names are the design system's existing ones; this feature adds no new mode.
- Only the web client page is in scope; native shells load the same page and benefit without separate work.
- No data, contract or settings change; no new screen, so no mockups.
