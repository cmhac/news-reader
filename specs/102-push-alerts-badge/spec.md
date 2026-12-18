# Feature Specification: Push alerts and unread newsletter badge

**Feature Branch**: `102-push-alerts-badge`

**Created**: 2026-12-18

**Status**: Draft

**UI impact**: significant

**Input**: User description: "Push alerts and an unread newsletter badge (GitHub issue 187). Chris's request (Dec 18): 'push alerts and unread newsletter counts. opt-in, prompted to choose when the user logs into the app for the first time (stored in the database so they're not re-prompted), and in settings. users should be able to choose the frequency of push alerts, which should say something like "you have <n> unread newsletters", and whether they want a badge for unread newsletter counts.' Saving newsletters is a separate feature (issue 186)."

## Background: what each platform allows

These facts shape the requirements below. Each was checked against the platform owner's documentation or engineering notes on Dec 18, 2026.

- **Browsers and installed web apps** get alerts through the standard Web Push service. On iPhone and iPad this works only for a web app added to the Home Screen, from iOS and iPadOS 16.4 (WebKit, "Web Push for Web Apps on iOS and iPadOS").
- **Every web push must show a visible alert.** Safari removes a site's push subscription after three pushes that show nothing (WebKit commit "Enforce silent push quota"); Chrome shows its own generic notice instead. So on the web, a badge cannot be updated quietly in the background: it changes only while the app is open or when a visible alert arrives.
- **App icon badge on the web** (the Badging API) works in installed web apps on iPhone and iPad from 16.4, only after the reader allows notifications (WebKit, "Badging for Home Screen Web Apps"), and in installed desktop Chromium apps. It is not available in Chrome on Android or in desktop Safari (MDN, "Display a badge on the app icon").
- **The iPhone app** (our native shell) can receive remote alerts only with a paid Apple Developer Program membership: a free Personal Team cannot use the Push Notifications capability (Apple Developer Forums, Apple DTS answer). The project builds the iPhone app with a free Personal Team until phase 4 (spec 031). The app can still set its own icon badge while it runs.
- **The Android app** receives remote alerts through Firebase Cloud Messaging. Android shows a dot or count on the icon from the app's alerts; a plain number badge depends on the phone's launcher.
- **The desktop app** (Electron) has no web push service, but while it runs it can show system alerts and a dock or taskbar count.

## Clarifications

### Session 2026-12-18

- Q: How often should readers be able to get unread newsletter alerts? → A: Three choices: "As they arrive" (at most one alert an hour), "A few times a day" (9 AM, 1 PM, 6 PM), and "Once a day" at a time the reader can pick. Everything has a default, so the reader never has to pick a time: "As they arrive" is preselected when alerts are turned on, and "Once a day" defaults to 8 AM (Chris, Dec 18).
- Q: Where should a reader be asked about alerts the first time? → A: A reader going through first-time setup answers it as the last step of setup. A reader who has already finished or skipped setup (including every existing reader) gets a one-time sheet over the feed instead (Chris, Dec 18).
- Q: If alerts are on, should each new device offer to turn them on there? → A: Yes. A one-tap "Turn on alerts on this device" offer, once per device, without repeating the full ask (Chris, Dec 18).
- Q: Can a push carry a yes/no flag for the icon count, besides the count and link? → A: Yes; it is not reader content and lets the icon count update when an alert arrives with the app closed (Chris, Dec 18). Applied to FR-021.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Get an alert when unread newsletters are waiting (Priority: P1)

A reader who turned alerts on gets a short alert on their phone or computer that says "You have 3 unread newsletters". It never names a sender or subject. Tapping it opens the app at the feed, where the unread newsletters are pinned at the top. Alerts come only as often as the reader chose, only when there is at least one unread newsletter, and only when something new arrived since the last alert.

**Why this priority**: It is the point of the feature: knowing that newsletters are waiting without opening the app.

**Independent Test**: Turn alerts on for a device, let a new newsletter arrive, and see one alert with the right count within the chosen frequency; tap it and land on the feed.

**Acceptance Scenarios**:

1. **Given** alerts are on at "As they arrive" and the reader has 2 unread newsletters, **When** a third newsletter arrives, **Then** the device shows "You have 3 unread newsletters" within the alert window and tapping it opens the feed.
2. **Given** alerts are on and the reader has 1 unread newsletter, **When** an alert is due, **Then** it reads "You have 1 unread newsletter" (singular).
3. **Given** alerts are on and the reader has read every newsletter, **When** an alert would be due, **Then** nothing is sent.
4. **Given** an alert was sent for 3 unread newsletters, **When** the next alert time comes and no newsletter has arrived since, **Then** no alert is sent, even if those 3 are still unread.
5. **Given** news items (outlets, Bluesky) arrive but no newsletters, **When** an alert time comes, **Then** nothing is sent: news is never counted.

---

### User Story 2 - Choose once, the first time, and never be asked again (Priority: P1)

The first time a reader signs in to the app, they are asked once whether they want alerts, how often, and whether they want the unread count on the app icon. They can say yes, pick their choices, or say "Not now". Whatever they choose is saved to their account, so they are not asked again on later app starts or after signing in again.

**Why this priority**: Alerts are opt-in. Without this ask, most readers would never find the setting.

**Independent Test**: Sign in with a new account, see the ask once, choose "Not now", restart the app and sign in again: the ask does not come back.

**Acceptance Scenarios**:

1. **Given** a new reader going through setup, **When** they reach the last step, **Then** the ask is that step, with alerts and badge both off until they turn them on.
2. **Given** the reader turns alerts on and picks a frequency, **When** they confirm, **Then** the device asks for the system notification permission, and once allowed the choice is saved and alerts start.
3. **Given** the reader chooses "Not now", **When** they start the app again later or sign in on the same account again, **Then** they are not asked again and alerts and badge stay off.
4. **Given** the reader turns alerts on but declines the system permission, **When** the ask closes, **Then** the app says alerts are blocked by the device and how to allow them, and records that the reader answered.
5. **Given** an existing reader (account made before this feature), **When** they next open the app, **Then** they see the ask once, as a sheet over the feed.
6. **Given** a reader who has already finished or skipped setup and never answered, **When** they reach the feed, **Then** the ask appears once as a sheet over the feed.

---

### User Story 3 - Change alerts and badge in Settings (Priority: P2)

In Settings a reader finds a "Notifications" section with the same choices: alerts on or off, how often, and the unread badge on or off. It also shows whether this device can receive alerts, and if the device blocks them, how to allow them.

**Why this priority**: Readers change their minds, and a "Not now" must be easy to undo.

**Independent Test**: In Settings, turn alerts on, change the frequency, turn the badge on and off; each change takes effect for the next alert and is saved to the account.

**Acceptance Scenarios**:

1. **Given** alerts are off, **When** the reader turns them on in Settings, **Then** the device asks for permission if needed and alerts start at the chosen frequency.
2. **Given** alerts are on, **When** the reader turns them off, **Then** no further alerts reach that reader's devices.
3. **Given** the reader changes the frequency, **When** the next alert is due, **Then** it follows the new frequency.
4. **Given** the device cannot receive alerts (for example an iPhone browser tab, not a Home Screen app), **When** the reader opens the section, **Then** it says plainly what to do instead (add the app to the Home Screen) and does not offer a switch that cannot work.

---

### User Story 4 - See the unread newsletter count on the app icon (Priority: P2)

A reader who turned the badge on sees the number of unread newsletters on the app icon where the platform supports it. It goes down as they read and clears at zero.

**Why this priority**: A glanceable count is what many readers want instead of, or as well as, alerts.

**Independent Test**: Turn the badge on in an installed app, read one newsletter, and see the icon number drop by one.

**Acceptance Scenarios**:

1. **Given** the badge is on and there are 4 unread newsletters, **When** the reader opens the app, **Then** the icon shows 4.
2. **Given** the badge shows 4, **When** the reader reads one newsletter, **Then** the icon shows 3 without restarting the app.
3. **Given** the badge is on, **When** the reader reads the last unread newsletter, **Then** the icon shows no badge.
4. **Given** the badge is turned off, **When** the change is saved, **Then** any badge on that device clears.
5. **Given** a platform that cannot show a number badge, **When** the reader looks at the badge choice, **Then** Settings says the badge is not available on this device.

---

### Edge Cases

- **Several devices.** Alerts go to every device on which the reader turned alerts on and allowed them. Reading on one device lowers the count sent to all of them at the next alert.
- **Signing out.** A device that signs out stops receiving alerts for that account at once.
- **Gmail disconnected or no approved senders.** No newsletters arrive, so no alerts are sent; the setting stays as chosen.
- **Permission revoked in system settings.** The app notices on next open, shows the device as blocked in Settings, and stops sending to it.
- **A device's alert address stops working** (app removed, subscription expired). The app stops sending to that device after the first failure and does not retry it.
- **Large counts.** Over 99 unread newsletters, the alert says the real number; a badge may show the platform's own cap.
- **Time zones and daily times.** Fixed-time frequencies follow the time zone of the reader's device, saved with their choice.
- **The reader is using the app when an alert is due.** The alert is still sent (web platforms require every push to show something); the feed already shows the same count.
- **Account deleted.** All of the reader's alert settings and device records are deleted with the account.

## Requirements *(mandatory)*

### Functional Requirements

**Choices and storage**

- **FR-001**: Alerts and the badge MUST both be off for every reader until the reader turns them on.
- **FR-002**: The app MUST save to the reader's account: whether alerts are on, the alert frequency, whether the badge is on, the reader's time zone, and whether (and when) the reader answered the first-time ask.
- **FR-003**: The frequency choices MUST be: "As they arrive" (at most one alert per hour), "A few times a day" (9 AM, 1 PM and 6 PM), and "Once a day" at a time the reader can change. Every choice MUST have a working default so the reader never has to pick anything beyond turning alerts on: "As they arrive" is preselected, and "Once a day" starts at 8 AM.

**First-time ask**

- **FR-004**: The first time a signed-in reader reaches the app with no saved answer, the app MUST ask once, offering alerts (with frequency), the badge, and "Not now".
- **FR-005**: Any answer, including "Not now" and closing the ask, MUST be saved to the account so the ask is not shown again on any later app start or sign-in.
- **FR-006**: Existing readers MUST see the ask once, the next time they open the app after this feature ships.
- **FR-007**: A reader going through setup (spec 062) MUST be asked as the last step of setup. A reader who has already finished or skipped setup, including every existing reader, MUST be asked with a one-time sheet over the feed. Both show the same controls, and skipping setup does not count as answering.
- **FR-008**: When the account already has alerts on but the current device has never been set up for them, the app MUST offer a one-tap "Turn on alerts on this device" (system permission is per device), without repeating the full ask. The offer is a dismissible banner above the feed, shown once per device; dismissing it is remembered for that device, and Settings can still turn alerts on there later.

**Settings**

- **FR-009**: Settings MUST have a "Notifications" section with an alerts switch, the frequency choice (shown only when alerts are on), and a badge switch.
- **FR-010**: The section MUST show this device's state in plain words: on, blocked by the device (with how to allow it), or not possible here (with what to do instead, such as adding the app to the Home Screen on iPhone).
- **FR-011**: Turning alerts on in Settings or in the ask MUST request the system notification permission only in response to the reader's tap, never on its own.

**Alerts**

- **FR-012**: An alert MUST read "You have N unread newsletters" ("1 unread newsletter" when N is 1), counting only newsletters that are unread in the app, the same count as the feed's newsletter count (spec 059). It MUST NOT name senders, subjects or any newsletter content.
- **FR-013**: An alert MUST be sent only when N is at least 1 and at least one newsletter arrived since the last alert sent to that reader.
- **FR-014**: Alerts MUST respect the chosen frequency: "As they arrive" sends at most one alert per hour; fixed-time choices send at most one alert per listed time, at that time (within the app's check interval) in the reader's time zone.
- **FR-015**: Tapping an alert MUST open the app at the main feed.
- **FR-016**: Alerts MUST reach: browsers and installed web apps that support Web Push (including Home Screen web apps on iPhone and iPad, iOS 16.4 or later), and the Android app. The desktop app MUST show the same alert while it is running. The iPhone app MUST say in Settings that alerts need the Home Screen web app until the app is distributed with a paid Apple account.
- **FR-017**: A device that signs out, turns alerts off, revokes permission, or whose alert address fails MUST stop receiving alerts.

**Badge**

- **FR-018**: When the badge is on, the app MUST show the unread newsletter count on the app icon on platforms that support a number badge, update it while the app is open as the count changes, and clear it at zero.
- **FR-019**: When alerts and the badge are both on, each alert MUST also update the badge where the platform allows it.
- **FR-020**: Settings MUST say when the badge cannot be shown on this device, or can only update while the app is open or when an alert arrives.

**Privacy and data**

- **FR-021**: The only reader data sent to a push service MUST be the unread count, a link to the feed, and a yes/no flag saying whether the reader turned the icon count on (so the phone can update the icon when an alert arrives with the app closed). Approved by Chris, Dec 18.
- **FR-022**: Device alert records MUST belong to one reader, be readable and changeable only by that reader (and the server job that sends alerts), and be deleted when the reader deletes their account.
- **FR-023**: Keys for push services MUST be set by hand in each service's settings and never appear in the repository, logs or pull request text (constitution IX).

### Key Entities

- **Alert preferences** (one per reader): alerts on or off, frequency, badge on or off, time zone, when the first-time ask was answered, when the last alert was sent.
- **Alert device** (many per reader): one device or browser that can receive alerts for the reader; its platform (web, Android, desktop), its push address, when it was added, and when it last failed.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A reader can turn alerts on, choose a frequency and the badge in under 30 seconds from the first-time ask.
- **SC-002**: With "As they arrive", a reader with alerts on gets an alert within 15 minutes of a new newsletter arriving, and never more than one alert per hour.
- **SC-003**: No reader receives an alert while they have zero unread newsletters, and no alert repeats a count when nothing new arrived (checked over one week of dev use).
- **SC-004**: After answering the first-time ask, a reader is never shown it again across app restarts, sign-outs and sign-ins on the same account.
- **SC-005**: The icon badge matches the feed's unread newsletter count within 5 seconds of reading a newsletter while the app is open, on platforms that support a number badge.
- **SC-006**: No alert text or push payload contains a sender name, subject or newsletter content.

## Assumptions

- The ask and the Settings section use the Kinds design system and work in light, dark and e-ink modes, on phone and desktop widths.
- An alert's title is the app's name ("News reader"); the body is the count sentence.
- Alerts are checked on the same schedule as newsletter ingest (Render cron every 10 minutes), so "As they arrive" means within one check of arrival.
- No quiet hours in this version: phones' own Focus or Do Not Disturb modes cover that.
- The iPhone native app gets remote alerts only after phase 4 (paid Apple account, app stores). Until then iPhone readers get alerts from the Home Screen web app; the native app only sets its own badge while open.
- The desktop app does not receive alerts while it is closed.
- Saving newsletters for later (issue 186) is a separate feature.
- "Unread" means unread in the app (spec 086: the app never takes read state from Gmail).
