/**
 * Scripted recordings: a route listed here is not just opened and scrolled, it is driven
 * through the states a reviewer needs to see (taps, typing, dialogs), so a clip shows
 * more than the first screen. The route string is the key; extra query words such as
 * `rec=` only name the script, and `demo=` picks a sample-app variant (apps/client
 * data/backend.ts). Spec 024 visual QA.
 */

export type Step =
  | {
      click: string;
      role?: string;
      in?: string;
      /** The role of the `in` container: a group unless set (a dialog for sheets). */
      inRole?: string;
      exact?: boolean;
      force?: boolean;
    }
  /** Opens an item's actions the way a phone does (long press); a right click on a computer. */
  | { hold: string }
  | { type: string; into: string; role?: string }
  | { select: string; in: string }
  | { key: string }
  | { scroll: number }
  | { back: true }
  /** Drags the text sideways by this far and lets go, to swipe its popup away (spec 131). */
  | { swipe: string; dx: number }
  | { wait: number };

/** The few Playwright calls a script uses, so tests can drive a fake page. */
export interface ScriptLocator {
  first(): ScriptLocator;
  getByRole(role: string, options: { name: string; exact?: boolean }): ScriptLocator;
  click(options?: { force?: boolean; button?: 'right' }): Promise<void>;
  pressSequentially(text: string, options: { delay: number }): Promise<void>;
  selectOption(option: { label: string }): Promise<unknown>;
  scrollIntoViewIfNeeded(): Promise<void>;
  boundingBox(): Promise<{ x: number; y: number; width: number; height: number } | null>;
}

export interface ScriptPage {
  getByRole(role: string, options: { name: string; exact?: boolean }): ScriptLocator;
  getByText(text: string, options: { exact: boolean }): ScriptLocator;
  waitForTimeout(ms: number): Promise<void>;
  keyboard: { press(key: string): Promise<void> };
  mouse: {
    wheel(dx: number, dy: number): Promise<void>;
    move(x: number, y: number): Promise<void>;
    down(): Promise<void>;
    up(): Promise<void>;
  };
  goBack(): Promise<unknown>;
}

/** How long each step's result stays on screen before the next one. */
export const PAUSE_MS = 1400;

/** A step that takes longer than this can't be done: its clip stops and the others carry on. */
export const STEP_LIMIT_MS = 8000;

export const RECORDING_SCRIPTS: Record<string, readonly Step[]> = {
  // Spec 149: queue two newsletters, open the queue from the Pile, read the first and undo that.
  '/feed?rec=reading-queue': [
    { wait: 1200 },
    { hold: 'Sample newsletter subject line' },
    { click: 'Add to queue', in: 'Actions for', inRole: 'dialog' },
    // E-reader: the Pile took its place on this page.
    { key: 'PageDown' },
    { hold: 'Sample newsletter issue 2' },
    { click: 'Add to queue', in: 'Actions for', inRole: 'dialog' },
    { key: 'PageUp' },
    { scroll: -900 },
    { wait: 800 },
    { click: 'Next of 2', exact: false },
    { wait: 1000 },
    { hold: 'Sample newsletter subject line' },
    { click: 'Mark read' },
    { wait: 1000 },
    { click: 'Undo' },
    { wait: 1000 },
  ],
  // Spec 149: Queue is first in Collections. In Edit mode an item moves up (the handle with the up
  // arrow key, or E-reader's button) and another is removed, with Undo.
  '/saved?demo=queue&rec=edit-queue': [
    { wait: 1200 },
    { click: 'Queue', in: 'Collections', inRole: 'navigation', exact: false },
    { wait: 1000 },
    { click: 'Edit' },
    { wait: 1000 },
    { click: 'Move Sample newsletter subject line up', exact: false },
    { key: 'ArrowUp' },
    { wait: 1000 },
    { click: 'Remove Sample newsletter subject line' },
    { wait: 1000 },
    { click: 'Undo' },
    { wait: 800 },
    { click: 'Done' },
    { wait: 1000 },
  ],
  // Spec 149: the Pile, the Queue page and Edit mode on a phone held sideways.
  '/feed?demo=queue&rec=sideways-queue': [
    { wait: 1500 },
    { click: 'Next of 5', exact: false },
    { wait: 1200 },
    { click: 'Edit' },
    { wait: 1200 },
    { click: 'Done' },
    { wait: 800 },
  ],
  // Spec 148: a phone held sideways (`rec=sideways…` picks its size): the feed, a card's menu, a
  // newsletter with its menu and Find, and the other pages.
  '/feed?rec=sideways-phone': [
    { wait: 1200 },
    { click: 'Latest', in: 'Topics', inRole: 'navigation' },
    { wait: 1200 },
    { scroll: 400 },
    { click: 'Newsletters', in: 'Topics', inRole: 'navigation' },
    { wait: 800 },
    { hold: 'Sample newsletter subject line' },
    { wait: 1200 },
    { key: 'Escape' },
    { click: 'Sample newsletter subject line', exact: false },
    { wait: 1500 },
    { click: 'More actions' },
    { wait: 1200 },
    { click: 'Find', role: 'menuitem' },
    { type: 'sample', into: 'Find', role: 'searchbox' },
    { wait: 1200 },
    { key: 'Escape' },
    { click: 'Back to feed' },
    { click: 'Sources', in: 'Main', inRole: 'navigation', exact: false },
    { wait: 1200 },
    { click: 'Collections', in: 'Main', inRole: 'navigation', exact: false },
    { wait: 1200 },
    { click: 'Settings', in: 'Main', inRole: 'navigation', exact: false },
    { wait: 1200 },
  ],
  // Spec 134: each filter on Sources shows its own things; Outlets ends with the outlet request.
  '/sources?demo=reader&rec=request-outlet': [
    { wait: 1200 },
    { click: 'Newsletters', exact: true },
    { click: 'Unread', exact: true },
    { click: 'Outlets', exact: true },
    { click: 'Missing an outlet?', role: 'link', exact: false },
    { back: true },
    { type: 'Houston Chronicle', into: 'Search sources', role: 'searchbox' },
    { click: 'Missing an outlet?', role: 'link', exact: false },
    { wait: 1200 },
  ],
  // Spec 131: save a newsletter and close the popup with its button, then save another and swipe the
  // popup away (E-reader has no swipe, so it stays there). Record with --real-time.
  '/feed?rec=popup-dismiss': [
    { wait: 1200 },
    { hold: 'Sample newsletter subject line' },
    { click: 'Save', exact: true },
    { wait: 800 },
    { click: 'Close' },
    { wait: 800 },
    { hold: 'Sample newsletter subject line' },
    { click: 'Unsave', exact: true },
    { hold: 'Sample newsletter subject line' },
    { click: 'Save', exact: true },
    { wait: 800 },
    { swipe: 'Saved', dx: 160 },
    { wait: 800 },
  ],
  // Spec 137: scroll through the sections while the topic bar follows, jump with its tabs, open a
  // topic from its heading and come back, then mark a newsletter read in the list at the top.
  // Record with --real-time.
  '/feed?rec=topic-sections': [
    { wait: 1500 },
    { scroll: 600 },
    { key: 'PageDown' },
    { wait: 800 },
    { scroll: 900 },
    { key: 'PageDown' },
    { wait: 800 },
    { click: 'More articles', in: 'Topics', inRole: 'navigation' },
    { wait: 1500 },
    { click: 'Local government, busier than usual', in: 'Topics', inRole: 'navigation' },
    { wait: 1500 },
    { click: 'Local government', exact: true },
    { wait: 1500 },
    { click: 'Back to Feed' },
    { wait: 1200 },
    { click: 'Newsletters', in: 'Topics', inRole: 'navigation' },
    { wait: 1200 },
    { hold: 'Sample newsletter subject line' },
    { wait: 800 },
    { click: 'Mark read', exact: true },
    { wait: 1500 },
  ],
  // Spec 141: the trend card at the end of Latest, every article of the trend, Back to the same
  // place, and a card in a topic section.
  '/feed?demo=trends&rec=trending': [
    { wait: 1200 },
    // Pages that scroll reach the card here. E-reader turns to it with the keys below.
    { scroll: 1350 },
    { wait: 1000 },
    { scroll: 1250 },
    { wait: 1800 },
    { click: 'Latest', in: 'Topics', inRole: 'navigation' },
    { key: 'PageDown' },
    { wait: 1000 },
    { key: 'PageDown' },
    { wait: 1200 },
    { click: 'All 9 articles' },
    { wait: 1500 },
    { key: 'PageDown' },
    { scroll: 600 },
    { wait: 1200 },
    { click: 'Back to Feed' },
    { wait: 1200 },
    { click: 'Local government', in: 'Topics', inRole: 'navigation', exact: false },
    { wait: 1500 },
  ],
  // Spec 141: Admin's notice while trending stories fail, then the sites found in trends, one of
  // them dismissed and one looked up to add.
  '/admin/outlets?demo=trends&rec=trending-admin': [
    { wait: 1200 },
    { click: 'Requests', role: 'link', exact: false },
    { wait: 1000 },
    { click: 'Dismiss', in: 'Found in trends: The Guam Daily Post' },
    { wait: 1000 },
    { click: 'Add outlet', in: 'Found in trends: The Baltimore Banner' },
    { wait: 1500 },
  ],
  // Spec 139: the newsletters, their earlier list and all of them, Back to the same place, then the
  // articles, and a topic with both parts.
  '/feed?rec=feed-parts': [
    { wait: 1500 },
    { scroll: 700 },
    { key: 'PageDown' },
    { wait: 800 },
    { scroll: 700 },
    { key: 'PageDown' },
    { wait: 800 },
    { click: 'All newsletters', exact: true },
    { wait: 1500 },
    { click: 'Back to Feed' },
    { wait: 1200 },
    { click: 'Latest', in: 'Topics', inRole: 'navigation' },
    { wait: 1500 },
    { click: 'AI', in: 'Topics', inRole: 'navigation' },
    { wait: 1200 },
    { click: 'AI', in: 'Feed', inRole: 'region', exact: true },
    { wait: 1500 },
    { scroll: 700 },
    { key: 'PageDown' },
    { wait: 1500 },
  ],
  // Spec 121: a topic from its heading, Follow beside its name, then Edit topics: find a topic, follow
  // it, move it up with the keyboard, and open it from the sheet.
  '/feed?rec=follow-topics': [
    { wait: 1200 },
    { click: 'Local government', exact: true },
    { wait: 1200 },
    { click: 'Follow Local government', exact: true },
    { wait: 1200 },
    // E-reader turns a page inside the topic; Light and Dark scroll.
    { key: 'PageDown' },
    { wait: 800 },
    { key: 'PageUp' },
    { wait: 800 },
    { click: 'Back to Feed' },
    { wait: 800 },
    { click: 'Edit topics', exact: true },
    { wait: 1200 },
    { type: 'mov', into: 'Search topics', role: 'searchbox' },
    { click: 'Follow Movies', exact: true },
    { type: '', into: 'Search topics', role: 'searchbox' },
    { key: 'Delete' },
    { click: 'Move Movies up or down' },
    { key: 'ArrowUp' },
    { wait: 800 },
    { click: 'Movies', exact: true },
    { wait: 1500 },
    { click: 'Back to Feed' },
    { wait: 1500 },
  ],
  // Specs 119, 137: the bar's tabs stay the same as they move the feed to their sections.
  // Spec 142: main topics the specific ones cover give up their places, so Sport fits; they stay
  // in Edit topics.
  '/feed?rec=covered-topics': [
    { wait: 800 },
    { click: 'Sport', in: 'Topics', inRole: 'navigation' },
    { wait: 1200 },
    { click: 'Edit topics', in: 'Topics', inRole: 'navigation' },
    { wait: 1800 },
  ],
  '/feed?rec=topic-bar': [
    { wait: 800 },
    { click: 'More articles', in: 'Topics', inRole: 'navigation' },
    { wait: 1200 },
    { click: 'Latest', in: 'Topics', inRole: 'navigation' },
    { wait: 1200 },
    { click: 'Newsletters', in: 'Topics', inRole: 'navigation' },
    { wait: 1200 },
  ],
  // Spec 114: a newsletter's own text size, from its ⋯ menu; only the email changes.
  '/feed/letter/demo-letter-1?rec=text-size': [
    { wait: 800 },
    { click: 'More actions' },
    { click: 'Text size for this newsletter', role: 'slider' },
    { key: 'End' },
    { wait: 1500 },
    { key: 'Home' },
    { wait: 1500 },
    { key: 'End' },
    { wait: 1500 },
  ],
  // Spec 114: the Settings size changes the app's text only; the newsletter opened after stays put.
  '/settings?rec=text-size': [
    { wait: 800 },
    { click: 'Text size', role: 'slider' },
    { key: 'End' },
    { wait: 2000 },
    { click: 'Feed', in: 'Main', inRole: 'navigation', exact: false },
    { wait: 800 },
    // At the largest text size, E-reader's first page holds only the notices.
    { key: 'PageDown' },
    { click: 'Sample newsletter subject line', exact: false },
    { wait: 1500 },
    { wait: 2000 },
  ],
  // Spec 109: Find in a newsletter. Open it from the ⋯ menu, type a word, step through the
  // matches and close the bar again.
  '/feed/letter/demo-letter-1?rec=find': [
    { wait: 800 },
    { click: 'More actions' },
    { click: 'Find', role: 'menuitem' },
    { type: 'the', into: 'Find', role: 'searchbox' },
    { wait: 800 },
    { key: 'Enter' },
    { wait: 800 },
    { key: 'Enter' },
    { wait: 800 },
    { key: 'Shift+Enter' },
    { wait: 800 },
    { key: 'Escape' },
    { wait: 800 },
  ],
  // Spec 133: Admin opens from the button on Settings, and its back arrow returns there.
  '/settings?rec=admin': [
    { wait: 1200 },
    { click: 'Admin', exact: false },
    { wait: 1200 },
    { click: 'Back to Settings' },
    { wait: 1200 },
  ],
  // Spec 125: titles and tab bars hold still while switching Admin tabs, then main pages.
  '/admin/outlets?rec=tabs': [
    { wait: 800 },
    { click: 'Runs', role: 'link' },
    { click: 'Users', role: 'link' },
    { click: 'Requests 2 waiting', role: 'link' },
    { click: 'Outlets', role: 'link' },
    { click: 'Sources', in: 'Main', inRole: 'navigation', exact: false },
    { click: 'Settings', in: 'Main', inRole: 'navigation', exact: false },
    { click: 'Feed', in: 'Main', inRole: 'navigation', exact: false },
  ],
  // Spec 078: an administrator adds an outlet from its Bluesky handle; the lookup shows
  // the account, its proof and recent link cards, and pre-fills the form.
  '/admin/outlets/new?rec=add-outlet': [
    { type: '@houstonchronicle.com', into: 'Find the outlet on Bluesky' },
    { click: 'Search' },
    { scroll: 500 },
  ],
  // Spec 106: search Bluesky accounts by a publication's name, see who verified each,
  // open one's whole profile, go back to the list and choose an account.
  '/admin/outlets/new?rec=search-accounts': [
    { type: 'Boston Globe', into: 'Find the outlet on Bluesky' },
    { click: 'Search' },
    { wait: 800 },
    { click: 'Profile for @bostonglobe.com' },
    { scroll: 600 },
    { scroll: 600 },
    { click: '‹ Back to results' },
    { click: 'Choose @bostonglobe.com' },
    { scroll: 500 },
  ],
  // Spec 124: one domain was added automatically and a doubtful one is ignored, then a domain
  // another outlet has is refused and a section is left out instead.
  '/admin/outlets/demo-outlet-10?rec=domains': [
    { wait: 1000 },
    { click: 'Ignore youtube.com' },
    { wait: 1000 },
    { click: '+ Add domain' },
    { type: 'chicagotribune.com', into: 'Domain or section' },
    { click: 'Add domain', exact: true },
    { wait: 1200 },
    { click: 'Cancel' },
    { click: '+ Add domain' },
    { type: 'hcn.org/podcasts', into: 'Domain or section' },
    { click: 'Leave out', role: 'radio' },
    { click: 'Add domain', exact: true },
    { wait: 1000 },
  ],
  // Spec 124: what was added, then how many people it takes goes from 3 to 10.
  '/admin/outlets/demo-outlet-2/shared?rec=people-needed': [
    { wait: 1200 },
    { scroll: 400 },
    { scroll: -400 },
    { click: '10 people', role: 'radio', exact: false },
    { wait: 1200 },
  ],
  // Spec 124: a story people shared is removed for every reader, asked first.
  '/admin/outlets/demo-outlet-5/shared?rec=remove-story': [
    { wait: 1000 },
    { click: 'Remove Harbor: City council passes budget after all-night meeting' },
    { wait: 1200 },
    { click: 'Remove story', exact: true },
    { wait: 1200 },
  ],
  // Spec 078 and 099: a reader's actions sit in a ⋯ menu (Make admin last); suspending asks first.
  '/admin/users?rec=suspend': [
    { click: 'More for casey@example.com' },
    { wait: 1000 },
    { click: 'Suspend', role: 'menuitem' },
    { wait: 800 },
    { key: 'Escape' },
  ],
  // Spec 096: an administrator invites an address, then cancels an invitation (asked first),
  // and the owner's invite-only switch asks before opening sign-up.
  '/admin/users?rec=invite': [
    { click: '+ Invite' },
    { type: 'new@example.com', into: 'Email address' },
    { click: 'Send invitation' },
    { wait: 800 },
    { click: 'Cancel', in: 'maya@example.com' },
    { click: 'Keep it' },
    { click: 'Invite-only sign-up', role: 'switch' },
    { wait: 800 },
    { click: 'Keep invite-only' },
  ],
  // Spec 084: Sources lists only followed outlets. A reader stops following one from its ⋯
  // menu, undoes it, then stops following two and opens Add new sources.
  '/sources?demo=reader&rec=followed': [
    { wait: 800 },
    { click: 'More for Chicago Tribune' },
    { click: 'Stop following', role: 'menuitem' },
    { wait: 1200 },
    { click: 'Undo' },
    { wait: 800 },
    { click: 'More for Tampa Bay Times' },
    { click: 'Stop following', role: 'menuitem' },
    { click: 'More for Miami Herald' },
    { click: 'Stop following', role: 'menuitem' },
    { wait: 800 },
    { click: 'Add new sources' },
    { wait: 1200 },
  ],
  // Spec 084: Discover cards with two headlines; search, no match with a request, follow.
  '/sources/discover?demo=discover&rec=discover': [
    { wait: 1200 },
    { scroll: 400 },
    { type: 'tamp', into: 'Search outlets', role: 'searchbox' },
    { click: 'Follow Tampa Bay Times' },
    { wait: 800 },
    { type: 'zz', into: 'Search outlets', role: 'searchbox' },
    { wait: 800 },
  ],
  // Spec 084: an outlet's preview before following, then Follow from its bar.
  '/sources/discover/demo-outlet-4?demo=discover&rec=preview': [
    { wait: 800 },
    { scroll: 500 },
    { click: 'Follow Tampa Bay Times' },
    { wait: 800 },
    { click: 'Back to Discover' },
    { wait: 1200 },
  ],
  // A new reader goes through setup (spec 062): the tour, choosing outlets, connecting
  // Gmail and the sample first pass filling the senders to review, then Finish.
  '/setup?demo=onboarding&rec=new-reader': [
    { click: 'Get started' },
    { click: 'The Washington Post in your feed', role: 'checkbox' },
    { click: 'Miami Herald in your feed', role: 'checkbox' },
    { click: 'Continue with 2 outlets' },
    // Spec 121: topics come after outlets.
    { click: 'Books', role: 'checkbox' },
    { click: 'AI', role: 'checkbox', exact: true },
    { click: 'Continue', exact: true },
    { click: 'Connect Gmail' },
    { wait: 3000 },
    { scroll: 300 },
    { wait: 3000 },
    // Spec 102: the last step asks about alerts and the icon count before Finish.
    { click: 'Continue', exact: true },
    { wait: 800 },
    { click: 'Finish' },
    { wait: 800 },
  ],
  // Spec 102: a reader already set up is asked once, in a sheet over the feed; defaults need
  // no choice, and Once a day shows the time (8:00 AM unless changed).
  '/feed?demo=reader&alerts=ask&rec=alerts-ask': [
    { wait: 800 },
    { click: 'Once a day', role: 'radio', exact: false },
    { select: '6:30 PM', in: 'Daily alert time' },
    // The feed under the sheet has its own Turn on (Gmail sync), so look in the sheet.
    { click: 'Turn on', in: 'Get newsletter alerts', inRole: 'dialog' },
    { wait: 1000 },
  ],
  // Spec 102: alerts already on for the account; a new device offers them with one tap.
  '/feed?demo=reader&alerts=offer&rec=alerts-offer': [
    { wait: 800 },
    { click: 'Turn on', in: 'Alerts on this device', inRole: 'complementary' },
    { wait: 1000 },
  ],
  // Spec 102: Settings › Notifications, each change saved at once.
  '/settings?demo=reader&rec=alerts-settings': [
    { scroll: 300 },
    { click: 'Alerts', role: 'switch' },
    { click: 'A few times a day', role: 'radio', exact: false },
    { click: 'Once a day', role: 'radio', exact: false },
    { select: '7:00 AM', in: 'Daily alert time' },
  ],
  // Spec 102: a device that blocks alerts says how to allow them.
  '/settings?demo=reader&alerts=blocked&rec=alerts-blocked': [{ scroll: 300 }, { wait: 1000 }],
  // A reader opens Request an outlet from the end of Discover (spec 084) and sends one;
  // Your requests then shows it Waiting beside the sample Added and Not added ones.
  '/sources/discover?demo=discover&rec=request': [
    { scroll: 2000 },
    { click: 'Request an outlet', exact: false },
    { type: 'Houston Chronicle', into: 'Outlet name' },
    { type: 'https://www.houstonchronicle.com/', into: 'Website' },
    { type: 'For Texas politics', into: 'Note (optional)' },
    { click: 'Send request' },
    { scroll: 400 },
    { wait: 800 },
  ],
  // Spec 088: a source opened from Sources goes back to Sources, an outlet or a newsletter.
  '/sources?demo=reader&rec=back-to-sources': [
    { wait: 800 },
    { click: 'Chicago Tribune', exact: false },
    { wait: 1400 },
    { click: 'Back to Sources' },
    { wait: 1200 },
    { click: 'Platformer', exact: false },
    { wait: 1400 },
    { click: 'Back to Sources' },
    { wait: 1200 },
  ],
  // Spec 088: an outlet opened from the request form, reached from Discover, goes back to Discover.
  '/sources/discover?demo=discover&rec=back-to-discover': [
    { scroll: 2000 },
    { click: 'Request an outlet', exact: false },
    { type: 'LA Times', into: 'Outlet name' },
    { type: 'latimes.com', into: 'Website' },
    { click: 'Send request' },
    { click: 'Open Los Angeles Times' },
    { wait: 1400 },
    { click: 'Back to Discover' },
    { wait: 1200 },
  ],
  // The refusals: no name, an outlet already listed, asking twice, and no connection.
  '/sources/request?demo=reader&rec=errors': [
    { click: 'Send request' },
    { type: 'LA Times', into: 'Outlet name' },
    { type: 'latimes.com', into: 'Website' },
    { click: 'Send request' },
    { type: 'Houston Chronicle', into: 'Outlet name' },
    { type: 'houstonchronicle.com', into: 'Website' },
    { click: 'Send request' },
    { type: 'Houston Chronicle', into: 'Outlet name' },
    { type: 'houstonchronicle.com', into: 'Website' },
    { click: 'Send request' },
    { type: 'Offline Daily', into: 'Outlet name' },
    { type: 'offline.example', into: 'Website' },
    { click: 'Send request' },
  ],
  // The administrator's Requests section: who asked, then answering one website.
  '/admin/requests?rec=requests': [
    { wait: 800 },
    { click: '✓ Added', in: 'Request: Axios Local' },
    { click: 'Not added', in: 'Request: Houston Chronicle' },
    { wait: 800 },
  ],
  // Spec 033 + 057: the newsletter frame's slim bar (Feed, bookmark, ⋯). The ⋯ menu marks the
  // letter unread.
  '/feed/letter/demo-letter-1?rec=letter-frame': [
    { wait: 800 },
    { click: 'More actions' },
    { wait: 800 },
    { click: 'Mark unread', role: 'menuitem' },
    { wait: 1200 },
  ],
  // Spec 057: the ⋯ menu on a newsletter with no public link: Share makes one and copies it,
  // the menu then offers Share public link and Stop sharing; Stop following asks first.
  '/feed/letter/demo-letter-2?rec=item-menu': [
    { wait: 800 },
    { click: 'More actions' },
    { wait: 1000 },
    { click: 'Share', role: 'menuitem' },
    { wait: 1500 },
    { click: 'More actions' },
    { wait: 1200 },
    { click: 'Stop following', role: 'menuitem' },
    { wait: 1500 },
    { click: 'Cancel' },
    { wait: 800 },
  ],
  // Spec 057: the public page of a shared newsletter, images hidden until Load images.
  '/shared/0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef?rec=public': [
    { wait: 1000 },
    { scroll: 300 },
    { click: 'Load images' },
    { wait: 1200 },
  ],
  // Spec 033: in a browser a news item opens at the publisher in a new tab; the feed stays put
  // and the item turns read.
  '/feed?rec=open-news': [
    { wait: 800 },
    // E-reader has the first news item on its third page; Light and Dark just scroll.
    { key: 'PageDown' },
    { key: 'PageDown' },
    { click: 'Sample lead headline', exact: false },
    { wait: 1500 },
  ],
  // Specs 035, 095: one search finds senders in every group and in Gmail, says which group each
  // is in, and says when nothing matches.
  '/sources/senders?rec=search': [
    { wait: 800 },
    { type: 'news', into: 'Search senders and Gmail', role: 'searchbox' },
    { wait: 800 },
    { type: 'deals', into: 'Search senders and Gmail', role: 'searchbox' },
    { wait: 800 },
    { type: 'zzz', into: 'Search senders and Gmail', role: 'searchbox' },
    { wait: 800 },
    { click: 'Clear search' },
    { scroll: 300 },
  ],
  // Spec 122: Sources is one A to Z list: search by name, the filters, then open a source and
  // come back.
  '/sources?demo=reader&rec=sources-list': [
    { wait: 1200 },
    { scroll: 400 },
    { scroll: -400 },
    { type: 'tampa', into: 'Search sources', role: 'searchbox' },
    { click: 'Clear search' },
    { click: 'Newsletters' },
    { click: 'Unread' },
    { click: 'Outlets' },
    { click: 'Tampa Bay Times', exact: false },
    { wait: 1000 },
    { click: 'Back to Sources' },
    { wait: 800 },
  ],
  // Spec 122: the small Follow button and the back arrow on a topic page.
  '/feed?demo=1&topic=local-government&rec=topic-follow': [
    { wait: 1200 },
    { click: 'Follow Local government', exact: false },
    { wait: 1200 },
    { click: 'Following Local government', exact: false },
    { wait: 1000 },
    { click: 'Back to Feed' },
    { wait: 800 },
  ],
  // Spec 122: "Show hidden items" is in Settings.
  '/settings?rec=show-hidden': [
    { wait: 800 },
    { click: 'Show hidden items', role: 'switch' },
    { wait: 1500 },
  ],
  // Spec 052: a waiting sender's caret opens its recent emails; one has none yet; Approve with
  // a list open.
  '/sources/senders?rec=previews': [
    { wait: 800 },
    { click: 'Recent emails from Platformer Weekend' },
    { wait: 1200 },
    { click: 'Recent emails from updates@render.com' },
    { click: 'Recent emails from Platformer Weekend' },
    { click: 'Recent emails from PBS' },
    { click: 'Approve PBS' },
    { wait: 1200 },
  ],
  // Spec 089: approving fetches the sender's last 30 days at once: the fetching notice, then how
  // many arrived; approving another and tapping Undo stops its fetch and keeps it waiting.
  '/sources/senders?rec=fetch-on-approve': [
    { wait: 800 },
    { click: 'Approve PBS' },
    { wait: 2600 },
    { click: 'Approve Platformer Weekend' },
    { click: 'Undo' },
    { wait: 1000 },
  ],
  // Specs 092, 122: the feed banner's Review opens Review newsletters.
  '/feed?rec=review-banner': [{ wait: 800 }, { click: 'Review', exact: true }, { wait: 1600 }],
  // Specs 092, 122: the review row on Sources opens Review newsletters; approve, Undo, reject,
  // back, then Stop following a newsletter from its ⋯ menu, which asks first.
  '/sources?rec=review-newsletters': [
    { wait: 1200 },
    { click: 'newsletters to review', role: 'link', exact: false },
    { wait: 800 },
    { click: 'Approve Platformer Weekend' },
    { wait: 1200 },
    { click: 'Undo' },
    { click: 'Reject PBS' },
    { wait: 1200 },
    { click: 'Back to Sources' },
    { wait: 800 },
    { click: 'More for Platformer' },
    { click: 'Stop following', role: 'menuitem' },
    { wait: 1400 },
    { key: 'Escape' },
  ],
  // Spec 095: a newsletter the model missed. From Sources, "Missing a newsletter?" opens the
  // search; typing searches your senders and your Gmail; Add approves it, then Undo.
  '/sources?rec=add-newsletter': [
    { wait: 800 },
    { scroll: 1200 },
    { click: 'Missing a newsletter?', role: 'link', exact: false },
    { wait: 800 },
    { type: 'heat', into: 'Search senders and Gmail', role: 'searchbox' },
    { wait: 1600 },
    { click: 'Add Heatmap AM' },
    { wait: 1600 },
    { click: 'Undo' },
    { wait: 1000 },
  ],
  // Spec 054: on a computer each recent email has "Open in Gmail" on its first-line row.
  '/sources/senders?rec=preview-links': [
    { wait: 800 },
    { click: 'Recent emails from Platformer Weekend' },
    { wait: 1500 },
    { click: 'Recent emails from PBS' },
    { wait: 1500 },
  ],
  // Spec 040: the sample reader's Gmail grant is read-only, so the feed offers to keep Gmail in
  // step; Not now hides the notice for good on this device.
  '/feed?rec=gmail-sync': [{ wait: 1200 }, { click: 'Not now' }, { wait: 1200 }],
  // Spec 069: Settings › Gmail no longer has a sync block; the clip shows the plain Gmail section.
  '/settings?rec=gmail-sync': [{ wait: 800 }, { scroll: 400 }, { wait: 1200 }],
  // Spec 118: a reader whose Gmail allows changes turns moving newsletters on, then off.
  '/settings?demo=gmail&rec=gmail-move': [
    { wait: 1200 },
    { click: 'Move newsletters out of my inbox', role: 'switch' },
    { wait: 2500 },
    { click: 'Move newsletters out of my inbox', role: 'switch' },
    { wait: 1200 },
  ],
  // Spec 118: a read-only Gmail connection is offered Allow instead of the switch.
  '/settings?rec=gmail-move-allow': [{ wait: 800 }, { scroll: 900 }, { wait: 2500 }],
  // Spec 128: opening the first pinned newsletter and leaving at once keeps it unread. Reading it to
  // the end marks it read, and it leaves the pinned group after 2 minutes with the feed on screen.
  '/feed?rec=pinned-leave': [
    { wait: 1000 },
    { click: 'Sample newsletter subject line', exact: false },
    { wait: 1000 },
    { scroll: 3000 },
    { wait: 5000 },
    { back: true },
    { wait: 2000 },
    { scroll: 500 },
    { wait: 1500 },
  ],
  // Spec 087: in E-reader the feed turns pages (Page Down, Page Up) instead of scrolling; in
  // Light and Dark the same keys scroll as before. The newsletter's page bar shows in letter-frame.
  '/feed?demo=reader&rec=pages': [
    { wait: 800 },
    { key: 'PageDown' },
    { key: 'PageDown' },
    { key: 'PageUp' },
    { key: 'PageUp' },
  ],
  // Spec 100: the bookmark beside ⋯ fills when the newsletter is saved and empties when tapped
  // again. (The Saved page has its own clips; phones hide the tabs while a letter is open.)
  '/feed/letter/demo-letter-1?rec=save': [
    { wait: 800 },
    { click: 'Save' },
    { wait: 1200 },
    { click: 'Save' },
    { wait: 1200 },
  ],
  // Spec 100: All on the Saved page; a saved newsletter opens from it, its bookmark unsaves it,
  // and back in All the card is gone.
  '/saved/all?rec=saved': [
    { wait: 1000 },
    { click: 'Sample newsletter issue 4', exact: false },
    { wait: 1500 },
    { click: 'Save' },
    { wait: 1200 },
    { back: true },
    { wait: 1500 },
  ],
  // Spec 110: Saved is a list of collections. Open one, go back, make a new collection and add
  // saved items to it from its empty state.
  '/saved?rec=collections': [
    { wait: 1000 },
    { click: 'Long reads', exact: false },
    { wait: 1500 },
    { click: 'Back to Collections' },
    { wait: 1000 },
    { click: 'New collection', exact: false },
    { type: 'Recipes', into: 'Name', role: 'textbox' },
    { click: 'Create' },
    { wait: 1500 },
    { click: 'Add saved items' },
    { wait: 1000 },
    { click: 'Sample newsletter issue 4', role: 'checkbox', exact: false },
    { click: 'Sample newsletter issue 7', role: 'checkbox', exact: false },
    { click: 'Add 2 items' },
    { wait: 1500 },
  ],
  // Spec 110: Add to collection from a feed card's actions, then open the collection from the bar.
  '/feed?rec=add-to-collection': [
    { wait: 1000 },
    { hold: 'Sample newsletter subject line' },
    { wait: 800 },
    { click: 'Save' },
    { wait: 1500 },
    { click: 'Add to collection' },
    { wait: 1000 },
    { click: 'Weekend', role: 'checkbox', exact: false },
    { wait: 800 },
    { click: 'Done' },
    { wait: 1200 },
    { click: 'Open' },
    { wait: 1500 },
  ],
  // Spec 110: inside a collection, Remove from <name>, then rename and delete the collection.
  '/saved/c/demo-collection-1?rec=tidy-collection': [
    { wait: 1000 },
    { hold: 'Sample newsletter issue 4' },
    { wait: 800 },
    { click: 'Remove from Long reads' },
    { wait: 1200 },
    { click: 'Collection actions' },
    { wait: 800 },
    { click: 'Rename' },
    { type: 'Long reads 2026', into: 'Name', role: 'textbox' },
    { click: 'Save name' },
    { wait: 1200 },
    { click: 'Collection actions' },
    { wait: 800 },
    { click: 'Delete collection' },
    { wait: 1000 },
    { click: 'Delete collection' },
    { wait: 1500 },
  ],
  // Spec 100: stopping following says the saved newsletter stays; it is still on Saved.
  '/feed/letter/demo-letter-4?rec=stop-keeps-saved': [
    { wait: 800 },
    { click: 'More actions' },
    { wait: 800 },
    { click: 'Stop following', role: 'menuitem' },
    { wait: 1800 },
    { click: 'Stop following' },
    { wait: 1200 },
    { click: 'Collections' },
    { wait: 1500 },
  ],
  // Saving the display mode fails: the mode still applies, with the notice.
  '/settings?demo=unsaved&rec=mode-not-saved': [
    { click: 'Dark Black background', role: 'radio' },
    { wait: 800 },
  ],
};

export const scriptFor = (route: string): readonly Step[] | undefined => RECORDING_SCRIPTS[route];

const SWIPE_MOVES = 12;
const SWIPE_PAUSE_MS = 30;

/** Does one action. The pause after it is the caller's. */
async function act(page: ScriptPage, step: Exclude<Step, { wait: number }>): Promise<void> {
  if ('click' in step) {
    const scope = step.in ? page.getByRole(step.inRole ?? 'group', { name: step.in }) : page;
    const target = scope
      .getByRole(step.role ?? 'button', { name: step.click, exact: step.exact ?? true })
      .first();
    await target.scrollIntoViewIfNeeded();
    // `force` presses where the element is even when something (a dimmed layer) is on top.
    await (step.force ? target.click({ force: true }) : target.click());
  } else if ('hold' in step) {
    const target = page.getByRole('button', { name: step.hold, exact: false }).first();
    await target.click({ button: 'right' });
  } else if ('type' in step) {
    const field = page.getByRole(step.role ?? 'textbox', { name: step.into, exact: true });
    await field.click();
    await page.keyboard.press('ControlOrMeta+A');
    await field.pressSequentially(step.type, { delay: 40 });
  } else if ('select' in step) {
    await page
      .getByRole('combobox', { name: step.in, exact: true })
      .selectOption({ label: step.select });
  } else if ('key' in step) {
    await page.keyboard.press(step.key);
  } else if ('swipe' in step) {
    const at = await page.getByText(step.swipe, { exact: true }).first().boundingBox();
    if (!at) throw new Error('nothing to swipe');
    const x = at.x + 8;
    const y = at.y + at.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    // Small moves with time between them, so a real-time clip shows the popup following.
    for (let i = 1; i <= SWIPE_MOVES; i += 1) {
      await page.mouse.move(x + (step.dx * i) / SWIPE_MOVES, y);
      await page.waitForTimeout(SWIPE_PAUSE_MS);
    }
    await page.mouse.up();
  } else if ('back' in step) {
    await page.goBack();
  } else {
    await page.mouse.wheel(0, step.scroll);
  }
}

/** Fails when `work` takes longer than one step may. */
async function withinLimit(work: Promise<void>): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`not possible within ${STEP_LIMIT_MS / 1000} seconds`)),
      STEP_LIMIT_MS,
    );
  });
  try {
    await Promise.race([work, limit]);
  } finally {
    clearTimeout(timer);
  }
}

/** Runs one script, pausing after each step so the clip shows every state. Names a step that fails. */
export async function runScript(page: ScriptPage, steps: readonly Step[]): Promise<void> {
  for (const [i, step] of steps.entries()) {
    if ('wait' in step) {
      await page.waitForTimeout(step.wait);
      continue;
    }
    try {
      await withinLimit(act(page, step));
    } catch (e) {
      const reason = (e as Error).message.split('\n')[0];
      throw new Error(`step ${i + 1} ${JSON.stringify(step)}: ${reason}`, { cause: e });
    }
    await page.waitForTimeout(PAUSE_MS);
  }
}
