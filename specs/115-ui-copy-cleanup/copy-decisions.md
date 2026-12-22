# Wording decisions

Proposed new wording for every piece of interface text of four words or more, on main at 9aae3b9 (Dec 19, 2026). Chris approved it on Dec 22, 2026. Changes made since then are listed under “Changed while building”.

435 entries, 4,654 words now and 3,575 proposed: 22 deleted, 231 shortened, 49 reworded, 22 lose only the final period, 111 kept. 16 of the changes also correct something that is not accurate.

Square brackets mark a part the app fills in. "Accuracy" marks a line whose current wording is wrong or leaves out something the reader should know. The source file and line of each number are in the last table.

## Shorter lines that change too

These have three words or fewer, or are parts of an entry below.

| Where | Now | Proposed |
| --- | --- | --- |
| Feed, Saved: end of the list | That is everything. | No more items |
| Feed: nothing new | That is everything. (with “since [time]” beside it) | Nothing new since [time] |
| Setup, step 1: point 3, title | Sources is yours | Change it in Sources |
| Review newsletters: approved sender’s count | Counting stored newsletters… | Counting newsletters… |
| Review newsletters: approved sender’s count | [N] stored newsletters | [N] newsletters |
| Settings › Display: Light | Paper grey ground | Light gray background |
| Settings › Display: Dark | True black | Black background |
| Admin: list did not load, title | Could not load | Couldn’t load |
| Feed, Saved: after sharing | Link copied. | Link copied |
| Saved: after deleting a kept newsletter | Newsletter deleted. | Newsletter deleted |
| Review newsletters: empty tabs | No senders waiting. / No approved senders. / No rejected senders. | No senders waiting / No approved senders / No rejected senders |
| Admin: remaining one-line notices | @[handle] is paused. / [name] is saved. / No posts yet. / No errors recorded. | @[handle] paused / [name] saved / No posts yet / No errors recorded |

## Landing page

| No. | Where | Now | Proposed | Decision |
| --- | --- | --- | --- | --- |
| 1 | Landing page: caption under the example feed | Example feed: sample items, not real stories. A news story, a newsletter and a Bluesky post, newest first. | Sample items, not real stories | Shorten |
| 2 | Landing page: point 1, title | News from the source | *(same)* | Keep |
| 3 | Landing page: point 1, text | Stories come from outlets’ official Bluesky accounts: the posts where they share their own links. | From outlets’ official Bluesky accounts, where they share their own links | Shorten |
| 4 | Landing page: point 2, title | Your newsletters, kept private | Newsletters from your Gmail | Reword |
| 5 | Landing page: point 2, text | Connect Gmail with read-only access and approve the senders you want. Only their newsletters are kept, for you alone, plus a short preview while you decide; other mail is never stored. | Connect Gmail and approve the senders you want. News reader keeps only their newsletters, plus a short preview while you decide. Other mail is never stored. | Shorten (accuracy) |
| 6 | Landing page: point 3, title | Read at the publisher | *(same)* | Keep |
| 7 | Landing page: point 3, text | Every story opens on the outlet’s own site, where your subscriptions and sign-ins work. No article text is copied. | Stories open on the outlet’s own site, so your subscriptions work. No article text is copied. | Shorten |
| 8 | Landing page: line above the title | A personal news reader | *(same)* | Keep |
| 9 | Landing page: title | Your outlets and newsletters, newest first. | Your news outlets and newsletters in one feed | Reword (accuracy) |
| 10 | Landing page: intro under the title | One list for the news outlets you follow and the newsletters you choose. No ranking and no algorithm: the newest item is on top, and every story opens at the publisher. | *(removed)* | Delete (accuracy) |
| 11 | Search results and link previews \| App install prompt | News reader: the news outlets you follow and the newsletters you choose, in one list, newest first. Stories open at the publisher. | The news outlets you follow and the newsletters you choose, in one feed. Stories open at the publisher. | Shorten (accuracy) |

## Sign-in

| No. | Where | Now | Proposed | Decision |
| --- | --- | --- | --- | --- |
| 12 | Sign-in page: Google button did not start | Could not start Google sign-in. | Couldn’t start Google sign-in. Try again. | Reword |
| 13 | Sign-in page: wrong 6-digit code | That code didn’t work. Check it, or send a new email and use the newest code. | That code didn’t work. Check it, or use the code in your newest email. | Shorten |
| 14 | Sign-in page: too many code tries | Too many tries. Wait a few minutes, then try again. | *(same)* | Keep |
| 15 | Sign-in page: checking the code while offline \| Sign-in page: asking for a link while offline \| Phone and desktop apps: sign-in return while offline | No connection. Check your internet, then try again. | You’re offline. Connect to the internet and try again. | Reword |
| 16 | Sign-in page: too many emails asked for | Too many links were asked for. Wait a few minutes, then try again. | Too many emails requested. Wait a few minutes, then try again. | Shorten |
| 17 | Sign-in page: problem under the email form | That address can’t receive sign-in links. Try another address. | *(same)* | Keep |
| 18 | Sign-in page: problem under the email form | Check the address and try again. | Check the address and try again | Period only |
| 19 | Sign-in page: account refused, invite-only | Your invitation is for [email]. There’s no invitation for [email], so no account was made and no email was sent. Use [email] instead. | Your invitation is for [email], not [email]. Use the invited address to sign in. | Shorten |
| 20 | Sign-in page: account refused, invite-only | Your invitation is for [email]. You picked the Google account [email], so no account was made. Continue with Google again and choose [email], or use the sign-in email. | Your invitation is for [email], but you chose [email]. Continue with Google again and choose the invited address, or sign in by email. | Shorten |
| 21 | Sign-in page: account refused, invite-only | News reader is invite-only for now. The invitation for [email] was cancelled or has expired. Ask the person who invited you to send a new one. | Your invitation for [email] was cancelled or has expired. Ask the person who invited you for a new one. | Shorten |
| 22 | Sign-in page: account refused, invite-only | News reader is invite-only for now. There’s no invitation for [address], so no account was made and no email was sent. If someone told you about the app, ask them to invite you. | News reader is invite-only, and there’s no invitation for [address]. Ask someone who uses it to invite you. | Shorten |
| 23 | Sign-in page: link opened but not valid | That link is no longer valid. Ask for a new one below. | That link no longer works. Get a new one below. | Shorten |
| 24 | Sign-in page: link opened but not valid | Open the link on the device where you asked for it. | Open the link on the device where you asked for it | Period only |
| 25 | Sign-in page: link opened but not valid | Sign-in did not complete. Try again. | Couldn’t sign you in. Try again. | Reword |
| 26 | Sign-in page from an invitation: line under the title | Create your account with [email]: continue with that Google account, or get a sign-in email. | Use [email] to create your account | Shorten |
| 27 | Sign-in page: line under the title | Your outlets and newsletters are waiting, newest first. | *(removed)* | Delete (accuracy) |
| 28 | Sign-in page: account suspended | This account is suspended. Nothing in it was deleted. Ask the person who runs the app to restore it. | This account is suspended. Nothing was deleted. Ask the person who runs News reader to restore it. | Shorten |
| 29 | Sign-in page: app has no server settings \| Whole app: no server settings | The app is not set up. | News reader isn’t set up | Shorten |
| 30 | Sign-in page: heading of the email problem notice | The link was not sent. | Couldn’t send the email | Shorten |
| 31 | Sample app only: after sending | This is the sample app; nothing was sent. | This is the sample app, so nothing was sent | Reword |
| 32 | Sign-in in the phone and desktop apps: waiting for Google | Continue in your browser. Choose your Google account there, then come back to the app. | Choose your Google account in the browser, then come back here | Shorten |
| 33 | Sign-in page: note under the Google button | Google may say the app is unverified: Google has not reviewed it yet. Choose Advanced, then continue to News reader. | Google may say the app is unverified because it hasn’t reviewed it yet. Choose Advanced, then continue to News reader. | Reword |
| 34 | Sign-in page: after the email is sent | We sent a sign-in link and a 6-digit code to [email]. Open the link on this device, or type the code here. | We emailed a link and a 6-digit code to [email]. Open the link on this device or enter the code. | Shorten |
| 35 | Sign-in page: after the email is sent | We sent a sign-in link to [email]. Open it on this device to finish signing in. | We emailed a sign-in link to [email]. Open it on this device. | Shorten |
| 36 | Sign-in page: after Send again | A new email was sent. Use the newest link or code. | New email sent. Use its link or code. | Shorten |
| 37 | Sign-in page: after Send again | A new link was sent. Use the newest one. | New email sent. Use its link. | Shorten |
| 38 | Sign-in page: code box label | Code from the email | *(same)* | Keep |
| 39 | Sign-in page: code box is empty or short | Enter the 6-digit code from the email. | Enter the 6-digit code from the email | Period only |
| 40 | Sign-in page: code button | Sign in with code | *(same)* | Keep |
| 41 | Sign-in page: link under the code box | Use a different email | *(same)* | Keep |
| 42 | Sign-in page: email not valid | Enter a full email address, like name@example.com. | Enter a full email address, like name@example.com | Period only |
| 43 | Sign-in page: email button | Email me a sign-in link | *(same)* | Keep |

## Connecting Gmail

| No. | Where | Now | Proposed | Decision |
| --- | --- | --- | --- | --- |
| 44 | Settings › Gmail and Setup: Connect Gmail did not start | Could not start connecting Gmail. | Couldn’t connect Gmail. Try again. | Reword |
| 45 | Settings › Gmail: disconnect failed | Could not disconnect Gmail. | Couldn’t disconnect Gmail. Try again. | Reword |
| 46 | Settings › Gmail and Setup: back from Google, not connected | Google did not allow Gmail access. Gmail was not connected. | Gmail wasn’t connected because Google didn’t allow access | Shorten |
| 47 | Settings › Gmail and Setup: back from Google, not connected | Gmail permission was not granted. Gmail was not connected. | Gmail wasn’t connected because permission wasn’t given | Shorten |
| 48 | Settings › Gmail and Setup: back from Google, not connected | Google did not share an address. Gmail was not connected. | Gmail wasn’t connected because Google didn’t share an address | Shorten |
| 49 | Settings › Gmail and Setup: back from Google, not connected | Saving the connection failed. Gmail was not connected. | Couldn’t connect Gmail. Try again. | Shorten |
| 50 | Settings › Gmail and Setup: back from Google, not connected | Gmail permission was declined. Gmail was not connected. | Gmail wasn’t connected because permission was declined | Shorten |
| 51 | Settings › Gmail and Setup: back from Google, not connected | Sign-in did not complete. Try again. | Couldn’t sign you in. Try again. | Reword |
| 52 | Settings › Gmail: picked a different Gmail account | Gmail has to be [email]. You picked [email]. The app connects only the Gmail account with your own address. Nothing from [email] was kept. | You chose [email]. Connect [email] instead, the address you sign in with. Nothing from [email] was kept. | Shorten |
| 53 | Setup, step 3: picked a different Gmail account | You picked [email]. Connect the Gmail account for [email], or skip this step for now. | You chose [email]. Connect [email], or skip this step. | Shorten |
| 54 | Notice after turning on Gmail sync | Gmail sync is on. Your newsletters get the label within about 10 minutes, older ones included. | Gmail sync is on. Your newsletters, including older ones, get the label within about 10 minutes. | Reword |
| 55 | Notice after Gmail sync was refused | Gmail syncing was not turned on. Newsletters keep arriving as before. | Gmail sync is still off. Newsletters still arrive here. | Shorten |
| 56 | Settings › Gmail: after disconnecting | Gmail disconnected. Stored credential and newsletters removed. | Gmail disconnected and newsletters deleted | Shorten |

## Setup

| No. | Where | Now | Proposed | Decision |
| --- | --- | --- | --- | --- |
| 57 | Setup, step 2: outlet not changed | [name] could not be changed. Try again. | Couldn’t change [name]. Try again. | Shorten |
| 58 | Setup, step 4: button while Gmail is checked | Continue, keep checking in the background | Continue while Gmail is checked | Shorten |
| 59 | Setup: step count | Step [N] of [N] | *(same)* | Keep |
| 60 | Setup, step 3: Gmail connected | Gmail is connected: [email]. Next, review the newsletters found there. | [email] is connected. Next, review your newsletters. | Shorten |
| 61 | Setup, step 3: box title | Find the newsletters you already get | *(same)* | Keep |
| 62 | Setup, step 3: box text | The app looks through your last 30 days of Gmail for mail that looks like a newsletter. You decide which ones go in your feed. | News reader checks your last 30 days of Gmail for newsletters. You choose which ones to add. | Shorten |
| 63 | Setup, step 3: small print | Until you approve a sender, the app keeps only the subject and first line of its 5 latest emails. Other mail is never stored. | Until you approve a sender, News reader keeps only the subject and first line of its 5 latest emails. Other mail is never stored. | Reword |
| 64 | Setup, step 3: picked a different Gmail account, first line | Gmail has to be [email]. | Connect [email] | Shorten |
| 65 | Setup, step 2: line under the title | These are the outlets in your feed now. Change them here or any time in Sources. | You can change these any time in Sources | Shorten |
| 66 | Setup, step 2: line under the title | Pick the outlets whose stories you want in your feed. Change this any time in Sources. | You can change these any time in Sources | Shorten |
| 67 | Setup, step 2: outlets did not load | The outlets could not be loaded. You can choose them later in Sources. | Couldn’t load outlets. You can choose them later in Sources. | Shorten |
| 68 | Setup, step 4: line under the title | Approve the ones you want in your feed. Rejecting one deletes what the app kept from it. | Approve the ones you want. Rejecting a sender deletes its email previews. | Shorten |
| 69 | Setup, step 4: none found yet | Senders show up here as they are found. | Looking for newsletters… | Shorten |
| 70 | Setup, step 4: none found | No senders are waiting. New ones show up under Review newsletters in Sources. | No newsletters to review. New ones appear in Sources. | Shorten |
| 71 | Setup, step 4: Gmail not connected | Gmail isn’t connected, so there is nothing to review yet. Connect it any time in Settings; its newsletters then wait for you under Review newsletters in Sources. | Connect Gmail in Settings to review newsletters | Shorten |
| 72 | Setup, step 1: title | Welcome to News reader | *(same)* | Keep |
| 73 | Setup, step 1: line under the title | Three quick steps and your feed is ready. You can skip any of them. | Set up your feed in three steps. You can skip any of them. | Shorten |
| 74 | Setup, step 1: point 1, title | One feed, newest first | News and newsletters in one feed | Reword (accuracy) |
| 75 | Setup, step 1: point | News and your newsletters arrive together. Nothing is ranked or hidden from you. | *(removed)* | Delete (accuracy) |
| 76 | Setup, step 1: point 2, title | Two kinds, two colors | Colors show the type | Reword |
| 77 | Setup, step 1: point | Blue marks news from outlets. Red marks newsletters from your Gmail. | Blue is news. Red is newsletters. | Shorten |
| 78 | Setup, step 1: point | Choose outlets and review newsletters there, any time. | Choose outlets and review newsletters | Shorten |
| 79 | Setup, step 4: Gmail check progress | Couldn’t check Gmail right now | Couldn’t check Gmail | Shorten |
| 80 | Setup, step 4: Gmail check progress | New senders will appear under Review newsletters as the background check finds them. | New newsletters to review will appear in Sources | Shorten |
| 81 | Setup, step 4: Gmail check progress | Checking your newest mail… | *(same)* | Keep |
| 82 | Setup, step 4: Gmail check progress | Checked [N] emails, back to [date] · [N] senders so far | *(same)* | Keep |
| 83 | Setup, step 4: Gmail check progress | Checked back to [date] | *(same)* | Keep |
| 84 | Setup, step 4: Gmail check progress | Checked your newest mail | *(same)* | Keep |
| 85 | Setup, step 4: Gmail check progress | [N] emails · [N] senders found. The rest of your last 30 days is checked in the background. | [N] emails checked, [N] senders found. Still checking the rest of your last 30 days. | Shorten |
| 86 | Setup, step 2: outlet checkbox | [name] in your feed | *(same)* | Keep |
| 87 | Setup, step 2: button | Continue with [N] outlets | *(same)* | Keep |

## Alerts prompt

| No. | Where | Now | Proposed | Decision |
| --- | --- | --- | --- | --- |
| 88 | One-time alerts prompt, title | Stay up to date | Get newsletter alerts | Shorten |
| 89 | Feed: one-time alerts prompt, and Setup step 5 | Get a short alert like “You have 3 unread newsletters”. It never says who sent what. You can change this any time in Settings. | Alerts say how many newsletters are unread, never who sent them. Change this any time in Settings. | Shorten |
| 90 | One-time alerts prompt: not saved | That was not saved. Try again. | Couldn’t save. Try again. | Shorten |
| 91 | Feed: bar on a second device, name read aloud | Alerts on this device | *(same)* | Keep |
| 92 | Feed: bar on a second device | Your alerts are on. Get them on this device too? | Get alerts on this device too? | Shorten |

## Feed

| No. | Where | Now | Proposed | Decision |
| --- | --- | --- | --- | --- |
| 93 | Feed: bar when an e-ink screen is detected | E-reader mode is on: this looks like an e-ink screen. | E-reader mode is on for this e-ink screen | Shorten |
| 94 | Feed: Gmail sync card, name read aloud | Keep Gmail in sync | *(same)* | Keep |
| 95 | Feed: Gmail sync card, title | Keep Gmail in sync | *(same)* | Keep |
| 96 | Feed: card asking to turn on Gmail sync | Label your newsletters “News reader” in Gmail, and mark them read there as they arrive. They stay unread here until you read them. Google asks once. | Label newsletters “News reader” in Gmail and mark them read there. They stay unread here until you read them. | Shorten |
| 97 | One-source feed: back button | Back to all sources | *(same)* | Keep |
| 98 | Feed: article link not valid | This link cannot be opened. | Couldn’t open this link | Shorten |
| 99 | Feed ⋯ menu: sharing failed | Could not share the link. | Couldn’t share the link. Try again. | Reword |
| 100 | Feed card: ⋯ button | More actions for [headline] | *(same)* | Keep |
| 101 | Feed of an outlet you don’t follow: note at the top | [name] isn’t in your feed. Its items show only here; choose it in Sources to add it. | You don’t follow [name]. Follow it in Sources to add it to your feed. | Shorten |
| 102 | Feed: pull to refresh | Checking for new items… | *(same)* | Keep |
| 103 | Feed: pull to refresh | Release to check for new items | *(same)* | Keep |
| 104 | Feed: pull to refresh | Pull to check for new items | *(same)* | Keep |
| 105 | Feed ⋯ menu: open row | Open in new tab | *(same)* | Keep |
| 106 | Feed: nothing new | Nothing has come in since [time]. New items show here when they arrive. | *(removed)* | Delete |
| 107 | Feed: no outlets or newsletters chosen, title | Your feed is empty | *(same)* | Keep |
| 108 | Feed: no outlets chosen, text | You haven’t chosen any news outlets yet. | *(removed)* | Delete |
| 109 | Feed: no outlets or newsletters chosen, text | You haven’t chosen any news outlets or approved any newsletters yet. | *(removed)* | Delete |
| 110 | Feed: nothing chosen, button | Choose outlets in Sources | *(same)* | Keep |
| 111 | One-source feed: nothing yet, title | Nothing from [name] yet. | Nothing from [name] yet | Period only |
| 112 | One-source feed: nothing yet, text | Its newest items will show here when they arrive. | *(removed)* | Delete |
| 113 | Feed: did not load, title | The feed did not load. | Couldn’t load your feed | Shorten |
| 114 | Feed: did not load, text | The server did not answer. Your items are safe. | *(removed)* | Delete |
| 115 | Feed: offline bar | You are offline. Loaded items still open; read marks save when you are back. | You’re offline. You can still open loaded items. | Shorten |
| 116 | Feed ⋯ menu: line at the top | Long press, right click, the ⋯ button, or the menu key on a focused item. | *(removed)* | Delete |
| 117 | Feed ⋯ menu: newsletter row | Stop following this newsletter | Stop following | Shorten |
| 118 | Feed › Sources panel: outlet you don’t follow | News outlet · hidden from your feed | Not in your feed | Shorten |
| 119 | Feed › Sources panel: close | Close the source list | Close sources | Shorten |
| 120 | Feed › Sources panel: search finds nothing | No sources match “[search]” | *(same)* | Keep |
| 121 | Feed › Sources panel: line under Show hidden items | Turns off again next time you open the app | Turns off when you reopen News reader | Shorten |
| 122 | Feed: banner when senders wait | [N] newsletters to review | *(same)* | Keep |
| 123 | Navigation: Sources count read aloud | [N] newsletters to review | *(same)* | Keep |
| 124 | Feed › Sources panel: search count | [N] sources match “[search]” | *(same)* | Keep |
| 125 | Navigation: Admin count read aloud | [N] outlet requests waiting | *(same)* | Keep |

## Newsletter reader

| No. | Where | Now | Proposed | Decision |
| --- | --- | --- | --- | --- |
| 126 | Newsletter ⋯ menu: after sharing | Link copied. Anyone with it can read this newsletter. | *(same)* | Keep |
| 127 | Newsletter ⋯ menu: sharing failed | Could not share the link. | Couldn’t share the link. Try again. | Reword |
| 128 | Newsletter ⋯ menu: after Stop sharing | Public link turned off. | Public link turned off | Period only |
| 129 | Newsletter: email over the size limit \| Newsletter: email over the size limit | This email is too large to show here. Open it in Gmail. | *(same)* | Keep |
| 130 | Newsletter: a link in it is not valid | This link cannot be opened. | Couldn’t open this link | Shorten |
| 131 | Newsletter: bookmark not saved | Couldn’t save. Check your connection and try again. | Couldn’t save. Try again. | Shorten |
| 132 | Newsletter ⋯ menu | Stop following this newsletter | Stop following | Shorten |
| 133 | Newsletter: no longer stored, title | This newsletter is no longer available. | This newsletter is no longer available | Period only |
| 134 | Newsletter: no longer stored, text | It may have been removed when Gmail was disconnected. | It may have been deleted when Gmail was disconnected | Reword |
| 135 | Newsletter in E-reader mode: page count | Page [N] of [N] | *(same)* | Keep |
| 136 | Stop following: change not saved | That change was not saved. Try again. | Couldn’t save. Try again. | Shorten |
| 137 | Stop following dialog: saved newsletters line | The newsletter you saved stays on your Saved page. | The newsletter you saved stays in Saved | Shorten |
| 138 | Stop following dialog: saved newsletters line | The [N] newsletters you saved stay on your Saved page. | The [N] newsletters you saved stay in Saved | Shorten |
| 139 | Stop following dialog | Its other newsletters will be removed from News reader, and new ones will not be stored. Your Gmail is not changed. You can follow it again from Review newsletters on Sources. | This deletes its other newsletters from News reader and stops new ones. Your Gmail doesn’t change. You can follow it again in Sources, under Review newsletters. | Shorten |
| 140 | Newsletter: box in place of a hidden picture | Remote image hidden: [description] | Image hidden: [description] | Shorten |

## Saved

| No. | Where | Now | Proposed | Decision |
| --- | --- | --- | --- | --- |
| 141 | Saved: naming a collection | You already have a collection called [name]. | You already have a collection called [name] | Period only |
| 142 | Saved: naming a collection | Give the collection a name. | Enter a name | Shorten |
| 143 | Saved: naming a collection | Use 40 characters or fewer. | Use 40 characters or fewer | Period only |
| 144 | Saved › collection: delete dialog | The collection goes away. Nothing is unsaved. | This collection is empty | Shorten |
| 145 | Saved › collection: delete dialog | The collection goes away. Its 1 item stays saved in All. | Its 1 item stays in Saved | Shorten |
| 146 | Saved › collection: delete dialog | The collection goes away. Its [N] items stay saved in All. | Its [N] items stay in Saved | Shorten |
| 147 | Saved: hint under the collection name box | Up to 40 characters. Only you can see your collections. | Up to 40 characters. Only you can see it. | Shorten |
| 148 | Saved: collection name not saved | Couldn’t save the name. Check your connection and try again. | Couldn’t save. Try again. | Shorten |
| 149 | Add to collection panel: line under the title | Everything saved stays in All. Tick every collection this belongs in. | *(removed)* | Delete |
| 150 | Add to collection panel: no collections yet | Make your first collection. | No collections yet | Shorten |
| 151 | Add to collection panel: change not saved | Couldn’t change the collection. Check your connection and try again. | Couldn’t save. Try again. | Shorten |
| 152 | Saved › Add items: nothing saved | Nothing is saved yet. | Nothing saved yet | Shorten |
| 153 | Saved › Add items: item already in the collection | [headline] (already in [name]) | *(same)* | Keep |
| 154 | Saved: article link not valid | This link cannot be opened. | Couldn’t open this link | Shorten |
| 155 | Saved: count under the title | [N] saved items · most recently saved first | [N] items · newest saves first | Shorten |
| 156 | Saved: count under the title | [N] items · most recently added first | [N] items · newest additions first | Shorten |
| 157 | Saved › collection: empty, title | Nothing in [name] yet | *(same)* | Keep |
| 158 | Saved › collection: empty, text | Add items you already saved, or choose Add to collection from any card’s ⋯ menu. | Add saved items here, or use Add to collection in any ⋯ menu | Shorten |
| 159 | Saved: after deleting a collection | Deleted [collection]. Its items are still in All. | Deleted [collection]. Its items are still in Saved. | Reword |
| 160 | Saved: after adding items to a collection | Added [N] items to [collection]. | Added [N] items to [collection] | Period only |
| 161 | Saved ⋯ menu: sharing failed | Could not share the link. | Couldn’t share the link. Try again. | Reword |
| 162 | Saved card: ⋯ button | More actions for [headline] | *(same)* | Keep |
| 163 | Saved ⋯ menu: open row | Open in new tab | *(same)* | Keep |
| 164 | Saved: count under the title | [N] saved items · [N] collections | [N] items · [N] collections | Shorten |
| 165 | Saved: nothing saved yet | While reading a newsletter, tap the bookmark next to ⋯ to keep it here. You can also choose Save from the ⋯ menu of a news article or newsletter in the feed. | Tap the bookmark in a newsletter, or choose Save in any ⋯ menu | Shorten |
| 166 | Saved: line under the All tile | [N] items · everything you save | [N] items | Shorten |
| 167 | Saved: line under New collection | Group saved items your way | *(removed)* | Delete |
| 168 | Delete this newsletter? dialog | You no longer follow [name], so this newsletter will be deleted. | You no longer follow [name], so unsaving this newsletter deletes it | Reword |
| 169 | After unsaving an item in collections | Removed from Saved and [N] collections. | Removed from Saved and [N] collections | Period only |

## Sources

| No. | Where | Now | Proposed | Decision |
| --- | --- | --- | --- | --- |
| 170 | Sources: following or stopping an outlet failed | Could not reach the server. Try again. | Couldn’t save. Try again. | Shorten |
| 171 | Sources: following or stopping an outlet failed | Only an administrator can change sources. | Only an admin can change sources | Reword |
| 172 | Sources: following or stopping an outlet failed | That account is no longer listed. | That account is no longer listed | Period only |
| 173 | Sources: following or stopping an outlet failed \| Sources: change not saved \| Add new sources: change not saved | The change was not saved. Try again. | Couldn’t save. Try again. | Shorten |
| 174 | Sources › Request an outlet: request refused or failed | The request was not sent. Check your connection and try again; what you typed is kept. | Couldn’t send your request. Try again. | Shorten |
| 175 | Sources › Request an outlet: request refused or failed | You already asked for [outlet]. We’ll answer that one first. | You already asked for [outlet] | Shorten |
| 176 | Sources › Request an outlet: request refused or failed | [Outlet] is already in the list. Nothing was sent. | [Outlet] is already in the list | Shorten |
| 177 | Sources › Request an outlet: request refused or failed | You have 10 requests waiting. Wait for an answer before asking for more. | You have 10 requests waiting. You can ask for more once one is answered. | Reword |
| 178 | Sources › Request an outlet: request refused or failed | Type the outlet’s name and website, such as houstonchronicle.com. | Enter the outlet’s name and website | Shorten |
| 179 | Sources › Request an outlet: request refused or failed \| Sources: following or stopping an outlet failed | You are signed out. Sign in again. | You’re signed out. Sign in again. | Shorten |
| 180 | Sources › Request an outlet: request refused or failed | The request was not sent. Try again; what you typed is kept. | Couldn’t send your request. Try again. | Shorten |
| 181 | Sources › Request an outlet: under a field | Type the outlet’s website, such as houstonchronicle.com. | Enter a website, such as houstonchronicle.com | Shorten |
| 182 | Sources › Request an outlet: under a field | Type the outlet’s name. | Enter the outlet’s name | Reword |
| 183 | Sources › Request an outlet: under a field | Keep the name under [N] characters. | Use [N] characters or fewer | Shorten |
| 184 | Sources › Request an outlet: under a field | Keep the note under [N] characters. | Use [N] characters or fewer | Shorten |
| 185 | Sources: after undoing a stop \| Add new sources: after following or stopping | [name] is in your feed. | Following [name] | Shorten |
| 186 | Sources: did not load | Sources did not load. | Couldn’t load your sources | Reword |
| 187 | Sources: did not load \| Add new sources: did not load \| Sources: newsletters did not load, server | The server did not answer. Try again soon. | Try again in a few minutes | Shorten |
| 188 | Sources: no outlets followed | You don’t follow any news outlets yet. Add some to see their stories in your feed. | You don’t follow any outlets yet | Shorten |
| 189 | Sources: intro under the title | Approve newsletters, open a source, or stop one. | *(removed)* | Delete |
| 190 | Sources: intro under the title, no Gmail | Open an outlet to see only its stories. | *(removed)* | Delete |
| 191 | Sources: after stopping an outlet \| Add new sources: after following or stopping | [name] is out of your feed. | Stopped following [name] | Shorten |
| 192 | Add new sources: did not load | Outlets did not load. | Couldn’t load outlets | Shorten |
| 193 | Add new sources: every outlet followed | You follow every outlet we have. | You follow every outlet | Shorten |
| 194 | Add new sources: request link \| Add new sources: request link | Missing a news site? Ask us to add it. | Missing a site? Request it | Shorten |
| 195 | Add new sources: search box, grey text inside | Search by name or website | *(same)* | Keep |
| 196 | Add new sources: count above the list | [N] outlets you don’t follow · A to Z | [N] outlets · A to Z | Shorten |
| 197 | Add new sources: search finds nothing | No outlet matches “[search]”. | No outlets match “[search]” | Shorten |
| 198 | Add new sources: request link after a search | Can’t find “[search]”? Ask us to add it. | Request “[search]” | Shorten |
| 199 | Add new sources: story link not valid \| Outlet preview page: story link not valid | This link cannot be opened. | Couldn’t open this link | Shorten |
| 200 | Sources: Gmail needs reconnecting | Google stopped the Gmail connection. Your decisions still save, but new mail will not arrive until you connect again. | Reconnect Gmail to get new newsletters | Shorten |
| 201 | Sources: link to all waiting senders | See all [N] waiting | *(same)* | Keep |
| 202 | Sources: newsletters did not load, title | Newsletters did not load. | Couldn’t load your newsletters | Reword |
| 203 | Sources: newsletters did not load, offline | You are offline. Try again when you are back online. | You’re offline. Connect to the internet and try again. | Shorten |
| 204 | Sources: no newsletters approved | Newsletters you approve show up here. | No newsletters yet. Approve a sender to add one. | Reword |
| 205 | Sources: line under Missing a newsletter? | Find it in your Gmail and add it | Search your Gmail | Shorten |
| 206 | Add new sources: Following button | Following [name]. Tap to stop following | *(same)* | Keep |
| 207 | Outlet card: stories did not load | Recent stories did not load. | Couldn’t load recent stories | Shorten |
| 208 | Outlet card: no stories \| Outlet preview page: no stories | No recent stories yet | *(same)* | Keep |
| 209 | Outlet card: link to stories | See recent stories from [name] | Recent stories | Shorten |
| 210 | Outlet preview page: did not load, title | This outlet did not load. | Couldn’t load this outlet | Shorten |
| 211 | Outlet preview page: did not load, text | It may have been removed, or the server did not answer. Go back and try again. | It may have been removed. Go back and try again. | Shorten |
| 212 | Outlet preview page: line under the name | Recent stories. Follow to see them in your feed. | Follow to add these to your feed | Shorten |
| 213 | Outlet preview page: list name | Recent stories from [name] | *(same)* | Keep |
| 214 | Request an outlet: sent | Thanks. We’ll look at adding [name]. | Request sent. We’ll look at adding [name]. | Reword |
| 215 | Request an outlet: intro | Tell us which news site you’d like to read here. We review every request and add outlets ourselves. | Which news site should we add? We review each request. | Shorten |
| 216 | Request an outlet: hint under Website | A web address, such as houstonchronicle.com. | Such as houstonchronicle.com | Shorten |

## Review newsletters

| No. | Where | Now | Proposed | Decision |
| --- | --- | --- | --- | --- |
| 217 | Gmail not connected, title | Newsletters come from your Gmail. | Connect Gmail to add newsletters | Reword |
| 218 | Gmail not connected, text | Connect Gmail and the app lists mail that looks like a newsletter here, for you to approve. It only reads; it never sends or deletes mail. | News reader lists senders that look like newsletters, and you choose which to add. It never sends or deletes your mail. | Shorten (accuracy) |
| 219 | Did not load, title | Senders did not load. | Couldn’t load senders | Shorten |
| 220 | Did not load, offline | You are offline. Nothing you decided was lost. | You’re offline. Connect to the internet and try again. | Reword |
| 221 | Did not load, server | The server did not answer. Nothing you decided was lost. | *(removed)* | Delete |
| 222 | Search box, name read aloud | Search your senders and Gmail | Search senders and Gmail | Shorten |
| 223 | Search box, grey text inside | Search your senders and Gmail | Search senders and Gmail | Shorten |
| 224 | Search box, grey text inside | Search senders by name or address | Search by name or address | Shorten |
| 225 | Note under the Waiting list | Looking for a newsletter that isn’t here? Type its name or part of its address above. The search also looks at the last 3 months of your Gmail, never Spam or Trash, and keeps nothing about senders you don’t add. | Search also checks the last 3 months of your Gmail | Shorten |
| 226 | Intro under the page title | Gmail mail that looks like a newsletter. Until you decide, the app keeps only the subject and first line of a sender’s 5 latest emails. Rejecting a sender deletes them. | Until you decide, News reader keeps only the subject and first line of a sender’s 5 latest emails. Rejecting deletes them. | Shorten |
| 227 | Notice: Gmail needs reconnecting | Google stopped the Gmail connection. Your decisions still save, but new mail will not arrive until you connect again. | Reconnect Gmail to get new newsletters | Shorten |
| 228 | Reject all waiting dialog | The app deletes the recent email previews it kept for them. Their mail stays in Gmail; the app just stops asking. You can undo straight after. | This deletes the email previews kept for them. Their mail stays in your Gmail. You can undo this right after. | Shorten |
| 229 | Reject an approved sender dialog | Its [N] stored newsletters will be deleted from your feed now. This cannot be undone. You can approve it again later; that brings back only the last 30 days. | This deletes its [N] newsletters from News reader, except any you saved. It can’t be undone. If you approve it again, only the last 30 days come back. | Shorten (accuracy) |
| 230 | Reject an approved sender dialog, button | Reject and delete [N] | *(same)* | Keep |
| 231 | Waiting tab, empty | When Gmail mail looks like a newsletter, its sender shows up here for you to approve or reject. | *(removed)* | Delete |
| 232 | Approved tab, empty | Approve a waiting sender to bring its newsletters into your feed. | *(removed)* | Delete |
| 233 | Rejected tab, empty | Senders you reject show up here, so you can change your mind. | *(removed)* | Delete |
| 234 | Note under the Rejected list | Approving a rejected sender brings back its newsletters from the last 30 days. | Approving a sender brings back its newsletters from the last 30 days | Shorten |
| 235 | Search: none of your senders match | None of your senders match “[search]”. | None of your senders match “[search]” | Period only |
| 236 | Search result count | [N] of your senders | *(same)* | Keep |
| 237 | Search result count | [N] of your senders, [N] in your Gmail | *(same)* | Keep |
| 238 | Search: one letter typed | Type at least 2 letters to search your Gmail. | Enter at least 2 letters to search Gmail | Shorten |
| 239 | Search: Gmail search failed | Couldn’t search your Gmail. Check your connection and try again. | Couldn’t search your Gmail. Try again. | Shorten |
| 240 | Search: Gmail needs reconnecting | Google stopped the Gmail connection, so the app can’t search your Gmail. Connect again to search it. | Reconnect Gmail to search it | Shorten |
| 241 | Search: nothing found in Gmail | No senders in the last 3 months of your Gmail match “[search]” either. Try part of the address, like the word after the @. | No matches in the last 3 months of your Gmail. Try part of the address, like the word after the @. | Shorten |
| 242 | Search: list of subjects | Recent subjects from [name] | *(same)* | Keep |
| 243 | Sender’s email previews: line at the top | Review some examples of recent emails from this sender | *(removed)* | Delete |
| 244 | Sender’s email previews: panel name | Recent emails from [sender] | *(same)* | Keep |
| 245 | Sender’s email previews: none | No recent emails to show yet. | No recent emails yet | Shorten |
| 246 | Sender’s email previews: did not load | Recent emails did not load. | Couldn’t load recent emails | Shorten |
| 247 | Sender’s email previews: Gmail link | Open in Gmail: [headline] | *(same)* | Keep |
| 248 | After approving a sender | Its newsletters from the last 30 days arrive after the next Gmail check, within about 10 minutes. | Newsletters from the last 30 days will arrive within about 10 minutes | Shorten |
| 249 | After approving a sender | Fetching its newsletters from the last 30 days… | Getting newsletters from the last 30 days… | Shorten |
| 250 | After approving a sender | [name]: no newsletters in the last 30 days. | [name]: no newsletters in the last 30 days | Period only |
| 251 | After approving a sender | [Sender]: [N] newsletters added. | Added [N] newsletters from [sender] | Reword |
| 252 | Approve or reject not saved | That change was not saved. Try again. | Couldn’t save. Try again. | Shorten |
| 253 | After adding a sender found in Gmail | [name] added. Its last 30 days are on the way. | Added [name]. Newsletters from the last 30 days are on the way. | Reword |
| 254 | After rejecting a sender | [name] rejected. Its stored newsletters were deleted. | Rejected [name]. Its newsletters were deleted, except any you saved. | Reword (accuracy) |
| 255 | After rejecting a sender | [Sender] rejected. [N] newsletters deleted. | Rejected [sender] and deleted [N] newsletters | Reword (accuracy) |
| 256 | Reject all waiting dialog, title | Reject all [N] waiting senders? | *(same)* | Keep |

## Settings

| No. | Where | Now | Proposed | Decision |
| --- | --- | --- | --- | --- |
| 257 | Settings › Gmail: connected | Connected: [email], since [date]. Disconnecting also removes your stored newsletters. | Connected to [email] since [date] | Shorten |
| 258 | Settings › Gmail: needs reconnecting | Google stopped the connection. Connect Gmail again to keep receiving newsletters. | Reconnect Gmail to get new newsletters | Shorten |
| 259 | Settings › Gmail: Disconnect Gmail? dialog | The app stops reading your Gmail and deletes your stored newsletters and your sender list. Your Gmail itself is not touched. | News reader stops reading your Gmail and deletes your newsletters, including saved ones, and your sender list. Your Gmail doesn’t change. | Reword (accuracy) |
| 260 | Settings › Gmail: not connected | Gmail is not connected. Connect it to bring approved newsletters into your feed. | Connect Gmail to add newsletters to your feed | Shorten |
| 261 | Settings › Notifications | At most one alert an hour | At most one an hour | Shorten |
| 262 | Settings › Notifications: choice | A few times a day | *(same)* | Keep |
| 263 | Settings › Notifications | 9 AM, 1 PM and 6 PM | *(same)* | Keep |
| 264 | Settings › Notifications | At the time you choose | *(removed)* | Delete |
| 265 | Settings › Notifications | At [time] unless you change it | At [time] | Shorten |
| 266 | Settings › Notifications: time menu | Time for the daily alert | Daily alert time | Shorten |
| 267 | Settings › Notifications: switch | Unread count on the app icon | *(same)* | Keep |
| 268 | Settings › Notifications: line under the switch | How many newsletters are unread | *(removed)* | Delete |
| 269 | Settings › Notifications: why Alerts is off here | Blocked by this device | Blocked on this device | Reword |
| 270 | Settings › Notifications: why Alerts is off here | Not available in a browser tab on iPhone | *(same)* | Keep |
| 271 | Settings › Notifications: why Alerts is off here | Not available in the iPhone app yet | *(same)* | Keep |
| 272 | Settings › Notifications: why Alerts is off here | Not available in this browser | *(same)* | Keep |
| 273 | Settings › Notifications: why Alerts is off here | Not available on this device yet | *(same)* | Keep |
| 274 | Settings › Notifications: why the icon count is off here | Not available in a browser tab | *(same)* | Keep |
| 275 | Settings › Notifications: why the icon count is off here | Not available on this device | *(same)* | Keep |
| 276 | Settings › Notifications: note under the controls | On iPhone, alerts work in the app added to your Home Screen. In Safari, tap Share › Add to Home Screen, then open News reader from there. | Alerts on iPhone need the Home Screen app. In Safari, tap Share › Add to Home Screen, then open News reader from there. | Shorten |
| 277 | Settings › Notifications: note under the controls | This device is blocking alerts from News reader. To allow them, open the notification settings of your phone, computer or browser and allow News reader. | Alerts are blocked. Allow News reader in this device’s or browser’s notification settings. | Shorten |
| 278 | Settings › Notifications: note under the controls | Alerts are not in the iPhone app yet. They work in the News reader web app added to your Home Screen. | Alerts aren’t in the iPhone app yet. They work in the web app added to your Home Screen. | Shorten |
| 279 | Settings › Notifications: note under the controls | On for this device. Alerts also go to your other devices where you turned them on. | On for this device and others where you turned them on | Shorten |
| 280 | Settings › Notifications: note under the controls | The number on the app icon changes only while News reader is open. | The icon count updates only while News reader is open | Shorten |
| 281 | After refusing alerts on this device | This device did not allow alerts. Your choice is saved; you can allow them later in Settings. | This device blocked alerts. You can allow them later in Settings. | Shorten |
| 282 | Settings › Account | Signed in with [Google or an email link], [date] | *(same)* | Keep |
| 283 | Settings › Display: line under a choice | Light or dark, as the device is set | Matches your device | Shorten |
| 284 | Settings › Display: line under a choice | Black and white, turns pages instead of scrolling. For e-ink screens | Black and white with page turns, for e-ink screens | Shorten |
| 285 | Settings › Display: not saved to the account | [Mode] is on for this device, but it could not be saved to your account. It will try again next time. | [Mode] is on for this device, but couldn’t be saved to your account | Shorten |
| 286 | Settings › Notifications: not saved | That change was not saved. Try again. | Couldn’t save. Try again. | Shorten |
| 287 | Settings › Notifications: off on this device | Alerts are on for your account but not on this device. Turn on for this device | Alerts are off on this device. Turn on | Shorten |
| 288 | Settings › Getting started: line under Run setup again | Keeps your current choices | *(same)* | Keep |
| 289 | Settings › Text size: note | Applies to this device only. | Only on this device | Shorten |
| 290 | Settings › Text size: sample text | The quick brown fox jumps over the lazy dog. This is how text looks across the app and in newsletters. | This is how text looks in the app and in newsletters | Shorten |

## Shared newsletter page

| No. | Where | Now | Proposed | Decision |
| --- | --- | --- | --- | --- |
| 291 | Link turned off, title | This newsletter is no longer shared. | This newsletter is no longer shared | Period only |
| 292 | Link turned off, text | The link may have been turned off by the person who shared it. | The person who shared it may have turned off the link | Shorten |
| 293 | Did not load | This newsletter could not be loaded. | Couldn’t load this newsletter | Shorten |
| 294 | Bar above the newsletter | Images are hidden so the sender cannot track this visit. | Images are hidden so the sender can’t track you | Shorten |
| 295 | Line at the bottom | Shared from News reader. Personal links, the footer and the reader’s email address were removed. | *(same)* | Keep |

## Privacy page

| No. | Where | Now | Proposed | Decision |
| --- | --- | --- | --- | --- |
| 296 | Privacy page: heading | What we read from Gmail | *(same)* | Keep |
| 297 | Privacy page: paragraph | If you connect Gmail, News reader asks for read-only access to your mailbox. It can never send, change or delete your email. It looks at your incoming messages to find newsletters. Messages that are not newsletters are discarded after the check and are never stored. | If you connect Gmail, News reader asks Google for permission to read and change your mail. Google’s permission also covers sending email, but News reader never sends, deletes or archives anything. It makes only two changes: it adds a “News reader” label to your newsletters and updates whether they’re marked read. It checks your incoming mail to find newsletters. Mail that isn’t a newsletter is discarded after the check and never stored. | Reword (accuracy) |
| 298 | Privacy page: paragraph | The app never looks at mail in Gmail’s Spam folder. Whatever Google filters out as spam is never read, checked or stored, and neither is your Trash or the mail you send. | *(same)* | Keep |
| 299 | Privacy page: paragraph | Right after you connect, the app on your device spends up to a minute reading the senders, subjects and first lines of your newest emails, so newsletters to review show up at once. It uses Google’s short-lived permission for this, which stays on your device and is never saved; the rest of your last 30 days is checked in the background. | *(same)* | Keep |
| 300 | Privacy page: paragraph | When you approve a sender, the app on your device fetches that sender’s newsletters from the last 30 days straight away. For this, our server asks Google for a fresh read-only permission that lasts about an hour and hands it to your device, which keeps it in memory only. The server also checks the size of the newsletters’ web pictures, so your device never contacts the senders’ picture servers during the fetch. If you undo the approval, what was fetched is deleted. | *(same)* | Keep |
| 301 | Privacy page: heading | How the app picks newsletters | *(same)* | Keep |
| 302 | Privacy page: paragraph | The app decides which senders look like newsletters with its own model, which runs on its own servers. No outside AI service sees your mail. Nothing is kept about senders it does not suggest. | *(same)* | Keep |
| 303 | Privacy page: paragraph | If the app missed a newsletter, you can search your Gmail from Review newsletters to add it. The search looks at the last 3 months, never Spam or Trash, and runs on your device. Nothing is kept about the senders you do not add. | *(same)* | Keep |
| 304 | Privacy page: paragraph | The first time a sender looks like a newsletter, it waits for your decision. Only newsletters from senders you approve are stored, for you alone. If you reject a sender, its stored newsletters are deleted at once. While a sender waits for your decision, the app keeps the subject, time and first line of up to five of its newest emails so you can review them; they are deleted as soon as you approve or reject the sender. Your Google access credential is stored encrypted and is never shown to anyone, including you. | The first time a sender looks like a newsletter, it waits for your decision. Only newsletters from senders you approve are stored, and only you can see them unless you share one by public link. If you reject a sender, its newsletters are deleted at once, except any you saved. While a sender waits for your decision, News reader keeps the subject, time and first line of up to five of its newest emails so you can review them; they are deleted as soon as you approve or reject the sender. Your Google access credential is stored encrypted and is never shown to anyone, including you. | Reword (accuracy) |
| 305 | Privacy page: paragraph | Pictures in newsletters from senders you approve load when you open them, straight from the sender’s own servers, so the sender can see that your device asked for a picture, and when. Tiny tracking pictures and pictures loaded by a newsletter’s style rules are always blocked. To pick a picture for a newsletter’s card in your feed, the app’s server also checks the size of its pictures. If you share a newsletter by public link, visitors see its pictures hidden until they choose to load them. Rejecting a sender stops its pictures from loading. | *(same)* | Keep |
| 306 | Privacy page: heading | Disconnecting and deleting your data | *(same)* | Keep |
| 307 | Privacy page: paragraph | Choose Disconnect Gmail in Settings. This deletes the stored credential, your Gmail connection, your stored newsletters and any email previews immediately. You can also remove access at any time in your Google account settings. | Choose Disconnect Gmail in Settings. This immediately deletes the stored credential, your Gmail connection, your newsletters (including saved ones) and any email previews. You can also remove access at any time in your Google account settings. | Reword (accuracy) |
| 308 | Privacy page: heading | The “unverified app” warning | *(same)* | Keep |
| 309 | Privacy page: paragraph | Google shows a warning because this app has not yet been through Google’s review for apps that read Gmail. It does not mean anything is wrong with your account. The app is limited to a small number of people until the review is complete. | *(same)* | Keep |

## Alerts and emails

| No. | Where | Now | Proposed | Decision |
| --- | --- | --- | --- | --- |
| 310 | Desktop app: unread alert \| Web and Android: unread alert \| Phone and web: unread alert sent by the server | You have [N] unread newsletters | *(same)* | Keep |
| 311 | Web alert when the count is unknown | You have unread newsletters | *(same)* | Keep |
| 312 | Invitation email: subject and title | You’re invited to News reader | *(same)* | Keep |
| 313 | Invitation email: intro | News reader puts the news outlets and the newsletters you follow in one quiet feed, newest first. Someone who runs it invited you to join. | News reader puts the news outlets and newsletters you follow in one feed. The person who runs it invited you to join. | Shorten (accuracy) |
| 314 | Invitation email: under the button | The button opens the sign-in page. Sign in with [email], by email or with the Google account for that address. This invitation works until [date]. | Sign in with [email], by email or with Google. This invitation works until [date]. | Shorten |
| 315 | Invitation email: last line | If you weren’t expecting this, you can ignore it; no account is made unless you sign in. | If you weren’t expecting this, you can ignore it. No account is made unless you sign in. | Reword |
| 316 | Confirm-your-address email: title | Confirm your email address | *(same)* | Keep |
| 317 | Confirm-your-address email: text | Follow the link below to confirm this email address and finish signing up. | Use this link to confirm your email address and finish signing up. | Shorten |
| 318 | Confirm-your-address email: above the code \| Sign-in email: above the code | Or type this code in the app: | Or enter this code in the app: | Reword |
| 319 | Confirm-your-address email: last line \| Sign-in email: last line | Use the code if the link opens somewhere you are not signing in, such as Safari when you use News reader from your iPhone’s Home Screen. | Use the code if the link opens in the wrong place, such as Safari when News reader is on your iPhone’s Home Screen. | Shorten |
| 320 | Sign-in email: text | Follow the link below to sign in. This link expires shortly and can only be used once. | Use this link to sign in. It expires soon and works once. | Shorten |

## Admin

| No. | Where | Now | Proposed | Decision |
| --- | --- | --- | --- | --- |
| 321 | Admin: any action that failed \| Admin › Users › Invite: invitation refused or failed | Could not reach the server. Nothing changed. Try again. | Couldn’t connect. Nothing changed. Try again. | Shorten |
| 322 | Admin: any action that failed | Only the owner can change who is an administrator. | Only the owner can change admins | Shorten |
| 323 | Admin: any action that failed | Administrators cannot be suspended or deleted. | Admins can’t be suspended or deleted | Reword |
| 324 | Admin: any action that failed \| Admin › Users › Invite: invitation refused or failed | Only an administrator can do that. | Only an admin can do that | Reword |
| 325 | Admin: any action that failed \| Add outlet: failed \| Outlet page: action failed | That did not work. Nothing changed. Try again. | That didn’t work. Nothing changed. Try again. | Shorten |
| 326 | Admin › Add outlet: Bluesky lookup failed | Type a Bluesky handle. | Enter a Bluesky handle | Reword |
| 327 | Admin › Add outlet: Bluesky lookup failed | Bluesky has no account with that handle. | No Bluesky account has that handle | Shorten |
| 328 | Admin › Add outlet: Bluesky lookup failed | That handle points at an account that does not name it back. | That handle points to an account that uses a different handle | Shorten |
| 329 | Admin › Add outlet: Bluesky lookup failed | Bluesky could not be reached. Try again in a minute. | Couldn’t reach Bluesky. Try again. | Shorten |
| 330 | Admin › Users › Invite: invitation refused or failed | Enter a full email address, like name@example.com. | Enter a full email address, like name@example.com | Period only |
| 331 | Admin › Users › Invite: invitation refused or failed | [email] already has an account. Nothing was sent. | [email] already has an account | Shorten |
| 332 | Admin › Users › Invite: invitation refused or failed | [email] already has an invitation. Use Resend on it instead. | [email] is already invited. Use Resend instead. | Shorten |
| 333 | Admin › Users › Invite: invitation refused or failed | That invitation is no longer open. Nothing was sent. | That invitation is no longer open | Shorten |
| 334 | Admin › Users › Invite: invitation refused or failed | Only the owner can turn invite-only on or off. | Only the owner can turn invite-only on or off | Period only |
| 335 | Admin › Users › Invite: invitation refused or failed | You were signed out. Sign in again and retry. | You’re signed out. Sign in again. | Shorten |
| 336 | Admin › Users › Invite: sent | Invitation sent to [email]. | Invitation sent to [email] | Period only |
| 337 | Admin › Users › Invite: saved, email not sent | Too many emails were sent in the last hour. The invitation for [email] is saved; Resend it later. | Invitation saved, but not emailed. Too many emails were sent this hour, so use Resend later. | Shorten |
| 338 | Admin › Users › Invite: saved, email not sent | Couldn’t reach the email service. The invitation for [email] is saved; Resend it. | Invitation saved, but not emailed. Use Resend to try again. | Shorten |
| 339 | Add outlet: Bluesky profile panel | Bluesky shows no verification for this account. | Not verified on Bluesky | Shorten |
| 340 | Add outlet: Bluesky profile panel | · Bluesky marks it no longer valid | · no longer valid on Bluesky | Shorten |
| 341 | Add outlet: Bluesky profile panel | · Bluesky lets this account verify others | · can verify others on Bluesky | Shorten |
| 342 | Add outlet: Bluesky profile panel, posts missing | Bluesky did not show its recent posts. | Couldn’t load recent posts | Shorten |
| 343 | Add outlet: Bluesky profile panel | [time] · [N] likes · [N] reposts | *(same)* | Keep |
| 344 | Add outlet: search finds nothing | No Bluesky accounts matched “[search]”. Try a shorter name, or the outlet’s web domain. | No accounts match “[search]”. Try a shorter name or the outlet’s domain. | Shorten |
| 345 | Add outlet: Bluesky down \| Outlet page: Bluesky down | Bluesky could not be reached. Try again. | Couldn’t reach Bluesky. Try again. | Shorten |
| 346 | After adding an account | @[handle] is added to [name]. | Added @[handle] to [name] | Shorten |
| 347 | After adding an outlet | [name] is added. The next pass reads it. | Added [name]. Its stories arrive within about 10 minutes. | Reword |
| 348 | Add outlet: intro | Search for its Bluesky account by name. Nothing is stored until you add it. | *(removed)* | Delete |
| 349 | Add outlet: search box label | Find the outlet on Bluesky | *(same)* | Keep |
| 350 | Add outlet: hint under the search box | A publication’s name, a handle, @handle or bsky.app profile link. | Name, handle or bsky.app link | Shorten |
| 351 | Add outlet: account already listed | That account is already listed under [outlet]. Nothing was added. | Already listed under [outlet] | Shorten |
| 352 | Add outlet: posts missing | Bluesky did not show its recent posts. You can still add it. | Couldn’t load recent posts. You can still add it. | Shorten |
| 353 | Add outlet: account posts no stories | None of its last [N] posts link a story, so it would bring in no stories. Add it anyway? | None of its last [N] posts link to a story. Add it anyway? | Shorten |
| 354 | Add outlet: account check | [N] of its last [N] posts link a story. | [N] of its last [N] posts link to a story | Reword |
| 355 | Add outlet: hint under a field | Filled in from the Bluesky account. Check it. | From the Bluesky account. Check it. | Shorten |
| 356 | Add outlet: field label | Short name (can’t change later) | *(same)* | Keep |
| 357 | Add outlet: hint under Short name | Used in links. Lower-case letters, numbers and dashes. | Used in links. Lowercase letters, numbers and dashes. | Reword |
| 358 | Add outlet: unverified account warning | No proof this is the outlet’s own account: the handle is not on [domain] and Bluesky shows no verification. Add it as unverified? | Can’t confirm this is the outlet’s own account. The handle isn’t on [domain] and Bluesky hasn’t verified it. Add it as unverified? | Shorten |
| 359 | Edit outlet: outlet gone \| Outlet page: outlet gone \| Outlet actions: refused by the database | That outlet is no longer listed. | *(same)* | Keep |
| 360 | Runs › error page: error gone | That error is no longer recorded. | That error is no longer recorded | Period only |
| 361 | Any Admin list that did not load | Couldn’t load [outlets, runs, users…]. Check your connection. | Couldn’t load [outlets, runs, users…] | Shorten |
| 362 | Users › Invitations: after turning invite-only on | Invite-only is on. New accounts need an invitation. | Invite-only is on | Shorten |
| 363 | Users › Invitations: after turning invite-only off | Sign-up is open. Anyone can create an account. | Sign-up is open to anyone | Shorten |
| 364 | Users › Invitations: none open | No open invitations. Use Invite to add someone. | No open invitations | Shorten |
| 365 | Users › Invitations: email failed | The email didn’t send. Try Resend. | Email not sent. Use Resend to try again. | Reword |
| 366 | Users › Invitations: line under Invite-only, on | Only invited addresses can create an account. People who already have one are not affected. | Only invited addresses can create an account. Existing accounts aren’t affected. | Shorten |
| 367 | Users › Invitations: line under Invite-only, off | Anyone who finds the app can create an account. Gmail stays limited to each person’s own address. | Anyone can create an account | Shorten |
| 368 | Users › Invitations: not the owner | Only the owner can turn this on or off. | Only the owner can change this | Shorten |
| 369 | Users › Invitations: cancel dialog | [email] won’t be able to create an account. The email you sent stops working. | [email] can’t create an account, and the link in the email stops working | Shorten |
| 370 | Users › Invitations: cancel dialog, title | Cancel the invitation for [email]? | Cancel invitation for [email]? | Shorten |
| 371 | Users › Invitations: after cancelling | The invitation for [email] is cancelled. | Invitation for [email] cancelled | Shorten |
| 372 | Users › Invitations: turn off invite-only dialog | Anyone who finds the app can create an account, by email or with Google. Waiting invitations keep working. Gmail stays limited to each person’s own address. | Anyone can create an account, by email or with Google. Waiting invitations keep working. Gmail stays limited to each person’s own address. | Shorten |
| 373 | Users › Invite panel: intro | They get an email with a button to the sign-in page. They can create an account only with this address, by email or with Google, and connect only this Gmail. The invitation works for 30 days. | They can sign up only with this address and connect only this Gmail. The invitation lasts 30 days. | Shorten |
| 374 | Outlet page: after resuming an account | @[handle] is read again. | @[handle] resumed | Shorten |
| 375 | Outlet page: Check handle result | Bluesky has no account with this id any more. | This Bluesky account no longer exists | Shorten |
| 376 | Outlet page: after changing a handle | The account now reads as @[handle]. | Handle changed to @[handle] | Shorten |
| 377 | Outlet page: handle moved warning | Handle moved: @[handle] no longer points at this account (noticed [time]). Reading stopped. Check the handle to see where it went. | @[handle] no longer points to this account (noticed [time]), so reading stopped. Check the handle to see where it went. | Shorten |
| 378 | Outlet page: reads failed warning | The last [N] reads failed. The next pass tries again. See runs | The last [N] reads failed. Next try within 10 minutes. See runs | Reword |
| 379 | Outlet page: Check handle result | The handle still points at this account. | The handle is still correct | Shorten |
| 380 | Outlet page: Check handle result | The account is now @[handle] (proof: [proof]). | The account is now @[handle] (proof: [proof]) | Period only |
| 381 | Outlet page: after resuming an outlet | [name] is read again. | [name] resumed | Shorten |
| 382 | Outlet page: after removing an account | @[handle] is removed. Its stories stay. | Removed @[handle]. Its stories stay. | Shorten |
| 383 | Outlet page: no accounts | No accounts: this outlet is not read. Add its Bluesky account. | No accounts, so no stories arrive. Add its Bluesky account. | Shorten |
| 384 | Outlet page: line by Remove outlet | Deletes the outlet, its accounts and the [N] stories it brought in, for every reader. | Deletes the outlet, its accounts and its [N] stories for every reader | Shorten |
| 385 | Outlet page: remove account dialog | The news feed stops reading this account. The stories it already brought in stay. | News reader stops reading this account. Its stories stay. | Shorten |
| 386 | Outlet page: remove outlet dialog | This deletes [outlet], its [N] accounts and the [N] stories it brought in, for every reader. It can’t be undone. | This deletes [outlet], its [N] accounts and its [N] stories for every reader. It can’t be undone. | Shorten |
| 387 | Outlet page: remove outlet dialog, box label | Type [name] to confirm | *(same)* | Keep |
| 388 | Outlets tab: intro | Outlets the news feed reads, and their Bluesky accounts. | *(removed)* | Delete |
| 389 | Outlets tab: none | No outlets yet. Add the first one from its Bluesky handle. | No outlets yet | Shorten |
| 390 | Outlets tab: heading | Needs a look · [N] | Needs attention · [N] | Shorten |
| 391 | Requests: who asked | [N] readers asked: [names] | *(same)* | Keep |
| 392 | Requests: none | No outlet requests are waiting. | No requests waiting | Shorten |
| 393 | Requests: after marking one | [website]: [N] requests are marked [status]. | [website]: [N] requests marked [status] | Shorten |
| 394 | Requests tab: intro | Outlets readers asked for. Add the outlet under Outlets, then mark it Added. | Add the outlet under Outlets, then mark it Added | Shorten |
| 395 | Runs › pass page: accounts heading | Accounts · [N] · [N] failed | *(same)* | Keep |
| 396 | Runs › pass page: no accounts | This pass recorded no account results. | No accounts in this pass | Shorten |
| 397 | Runs tab | A pass started at [time] and is still running. | Running since [time] | Shorten |
| 398 | Runs tab | Last pass [time] finished in [time]. [N] accounts failed. | Last pass [time], took [time]. [N] accounts failed. | Shorten |
| 399 | Runs › Errors: intro | Errors the workers recorded, grouped when they are the same error. Most recently seen first. | Newest first, with repeats grouped | Shorten |
| 400 | Runs tab | [N] times · first [date] · last [time] | *(same)* | Keep |
| 401 | Runs tab: heading | Runs, nothing in 7 days | Nothing in 7 days | Shorten |
| 402 | Runs tab: nothing in 7 days | No passes in the last 7 days. The last one was [time]. | Last pass: [time] | Shorten |
| 403 | Runs tab: intro | Ingest passes of the last 7 days, newest first. News is read every 10 minutes. | Last 7 days. News is read every 10 minutes. | Shorten |
| 404 | Users: make admin dialog, title | Make [email] an admin? | *(same)* | Keep |
| 405 | Users: make admin dialog | [email] will see Admin the next time the app opens: outlets, runs, every user’s email and these controls. | [email] will see all of Admin: outlets, runs, every user’s email and these controls | Shorten |
| 406 | Users: after making an admin | [email] is an admin. | [email] is now an admin | Reword |
| 407 | Users: remove admin dialog, title | Remove admin from [email]? | *(same)* | Keep |
| 408 | Users: remove admin dialog | [email] loses every admin screen and action straight away. | [email] loses access to Admin right away | Shorten |
| 409 | Users: after removing an admin | [email] is no longer an admin. | [email] is no longer an admin | Period only |
| 410 | Users: suspend dialog | [email] is signed out and can’t sign in or use the app until unsuspended. Nothing they have is deleted. | [email] is signed out and can’t sign in until unsuspended. Nothing is deleted. | Shorten |
| 411 | Users: unsuspend dialog | [email] can sign in again, with everything as before. | [email] can sign in again. Nothing was deleted. | Shorten |
| 412 | Users: after unsuspending | [email] can sign in again. | [email] can sign in again | Period only |
| 413 | Users: delete dialog | This deletes [email] and everything that is theirs: stored newsletters, senders, the Gmail connection, followed outlets, reading state, shared links and outlet requests. It can’t be undone. To keep their data, suspend them instead. | This deletes [email] and all their data: newsletters, senders, the Gmail connection, followed outlets, reading history, shared links and outlet requests. It can’t be undone. To keep their data, suspend them instead. | Shorten |
| 414 | Users tab: intro | Everyone with an account, and the people you invited. Nothing a reader reads or receives is shown here. Only the owner can make someone an admin or remove the role. | Reading activity isn’t shown. Only the owner can add or remove admins. | Shorten |
| 415 | Users: delete dialog, box label | Type [email] to confirm | *(same)* | Keep |
| 416 | Bluesky verification badge | ⚠ Check no longer valid | *(same)* | Keep |
| 417 | Outlet page: proof the account is real | handle on the outlet’s domain | *(same)* | Keep |
| 418 | Outlets and runs: status line | [N] reads failed in a row | *(same)* | Keep |
| 419 | Outlets and runs: status line \| Outlets and runs: status line | Not read: no active account | *(same)* | Keep |
| 420 | Outlets and runs: status line | last good read [time] | *(same)* | Keep |
| 421 | Outlets and runs: status line | Last good read [time] | *(same)* | Keep |
| 422 | Outlets and runs: status line | [N] failed in a row | *(same)* | Keep |
| 423 | Outlets and runs: status line | Not read: handle moved | *(same)* | Keep |
| 424 | Outlets and runs: status line | Read every 10 minutes | *(same)* | Keep |
| 425 | Outlets and runs: status line | [N] min [N] s | *(same)* | Keep |
| 426 | Outlets and runs: status line | [N] emails seen · [N] newsletters stored | *(same)* | Keep |
| 427 | Outlets and runs: status line | [N] posts seen · [N] stories written | *(same)* | Keep |
| 428 | Add or edit outlet: refused by the database | The outlet needs a name, a homepage and a domain. | *(same)* | Keep |
| 429 | Add outlet: refused by the database | The short name may use lower-case letters, digits and dashes. | *(same)* | Keep |
| 430 | Add outlet: refused by the database | Another outlet already uses the short name [name]. | *(same)* | Keep |
| 431 | Remove outlet dialog: refused by the database | Type the outlet’s name to remove it. | *(same)* | Keep |
| 432 | Add outlet: refused by the database | That Bluesky account already belongs to [outlet]. | *(same)* | Keep |
| 433 | User actions: refused by the database | That account no longer exists. | *(same)* | Keep |
| 434 | Make admin dialog: refused by the database | Unsuspend the account before making it an administrator. | *(same)* | Keep |
| 435 | Delete user dialog: refused by the database | Type the account’s email to delete it. | *(same)* | Keep |

## Changed while building

Not in the list Chris approved. The first two lines are text that spec 114 (newsletter text size) added after the list was made. The rest follow the same rules in lines the list missed.

| Where | Now | New |
| --- | --- | --- |
| Settings › Text size: note (replaces 289) | Changes the app’s text on this device. Each newsletter has its own size, in its ⋯ menu. | Only on this device. Each newsletter has its own size in its ⋯ menu. |
| Settings › Text size: sample text (replaces 290) | The quick brown fox jumps over the lazy dog. This is how text looks across the app. | This is how text looks in News reader |
| Newsletter ⋯ menu: size slider (spec 114) | Text size for this newsletter | *(same)* |
| Admin: a list did not load | Could not load, then Couldn’t load [what]. Check your connection. | Couldn’t load [what] |
| Admin › Runs: label | Did not finish | Didn’t finish |
| Newsletter: a picture that is hidden | Remote image hidden | Image hidden |
| Saved: a new collection failed | The collection was not made | Couldn’t save. Try again. |
| One-line notices, such as Stopped following [name] | End with a period | No final period |

## Source locations

| No. | File and line |
| --- | --- |
| 1 | `apps/client/src/pages/ExampleFeed.tsx:56` |
| 2 | `apps/client/src/pages/Landing.tsx:9` |
| 3 | `apps/client/src/pages/Landing.tsx:10` |
| 4 | `apps/client/src/pages/Landing.tsx:13` |
| 5 | `apps/client/src/pages/Landing.tsx:14` |
| 6 | `apps/client/src/pages/Landing.tsx:17` |
| 7 | `apps/client/src/pages/Landing.tsx:18` |
| 8 | `apps/client/src/pages/Landing.tsx:34` |
| 9 | `apps/client/src/pages/Landing.tsx:35` |
| 10 | `apps/client/src/pages/Landing.tsx:36` |
| 11 | `apps/client/index.html:17 | apps/client/public/manifest.webmanifest:5` |
| 12 | `apps/client/src/auth/google.ts:107` |
| 13 | `apps/client/src/auth/google.ts:161` |
| 14 | `apps/client/src/auth/google.ts:177` |
| 15 | `apps/client/src/auth/google.ts:180 | apps/client/src/auth/google.ts:197 | apps/client/src/native/returnHandler.ts:9` |
| 16 | `apps/client/src/auth/google.ts:194` |
| 17 | `apps/client/src/auth/google.ts:200` |
| 18 | `apps/client/src/auth/google.ts:202` |
| 19 | `apps/client/src/auth/inviteOnly.ts:43` |
| 20 | `apps/client/src/auth/inviteOnly.ts:46` |
| 21 | `apps/client/src/auth/inviteOnly.ts:49` |
| 22 | `apps/client/src/auth/inviteOnly.ts:53` |
| 23 | `apps/client/src/auth/useConnection.ts:57` |
| 24 | `apps/client/src/auth/useConnection.ts:58` |
| 25 | `apps/client/src/auth/useConnection.ts:59` |
| 26 | `apps/client/src/pages/SignIn.tsx:42` |
| 27 | `apps/client/src/pages/SignIn.tsx:50` |
| 28 | `apps/client/src/pages/SignIn.tsx:56` |
| 29 | `apps/client/src/pages/SignInArea.tsx:24 | apps/client/src/shell/ConfigError.tsx:8` |
| 30 | `apps/client/src/pages/useSignIn.ts:8` |
| 31 | `apps/client/src/shell/AppContext.tsx:151` |
| 32 | `packages/ui/src/components/SignInPanel/SignInPanel.tsx:87` |
| 33 | `packages/ui/src/components/SignInPanel/SignInPanel.tsx:98` |
| 34 | `packages/ui/src/components/SignInPanel/SignInPanel.tsx:109` |
| 35 | `packages/ui/src/components/SignInPanel/SignInPanel.tsx:115` |
| 36 | `packages/ui/src/components/SignInPanel/SignInPanel.tsx:124` |
| 37 | `packages/ui/src/components/SignInPanel/SignInPanel.tsx:125` |
| 38 | `packages/ui/src/components/SignInPanel/SignInPanel.tsx:130` |
| 39 | `packages/ui/src/components/SignInPanel/SignInPanel.tsx:144` |
| 40 | `packages/ui/src/components/SignInPanel/SignInPanel.tsx:159` |
| 41 | `packages/ui/src/components/SignInPanel/SignInPanel.tsx:167` |
| 42 | `packages/ui/src/components/SignInPanel/SignInPanel.tsx:189` |
| 43 | `packages/ui/src/components/SignInPanel/SignInPanel.tsx:194` |
| 44 | `apps/client/src/auth/google.ts:136` |
| 45 | `apps/client/src/auth/google.ts:207` |
| 46 | `apps/client/src/auth/google.ts:271` |
| 47 | `apps/client/src/auth/google.ts:275` |
| 48 | `apps/client/src/auth/google.ts:282` |
| 49 | `apps/client/src/auth/google.ts:303` |
| 50 | `apps/client/src/auth/google.ts:326` |
| 51 | `apps/client/src/auth/google.ts:329` |
| 52 | `apps/client/src/auth/inviteOnly.ts:58` |
| 53 | `apps/client/src/auth/inviteOnly.ts:63` |
| 54 | `apps/client/src/auth/useConnection.ts:61` |
| 55 | `apps/client/src/auth/useConnection.ts:62` |
| 56 | `apps/client/src/auth/useConnection.ts:274` |
| 57 | `apps/client/src/pages/Setup.tsx:111` |
| 58 | `apps/client/src/pages/Setup.tsx:174` |
| 59 | `apps/client/src/pages/setup/SetupFrame.tsx:34` |
| 60 | `apps/client/src/pages/setup/StepGmail.tsx:20` |
| 61 | `apps/client/src/pages/setup/StepGmail.tsx:26` |
| 62 | `apps/client/src/pages/setup/StepGmail.tsx:27` |
| 63 | `apps/client/src/pages/setup/StepGmail.tsx:31` |
| 64 | `apps/client/src/pages/setup/StepGmail.tsx:37` |
| 65 | `apps/client/src/pages/setup/StepOutlets.tsx:33` |
| 66 | `apps/client/src/pages/setup/StepOutlets.tsx:34` |
| 67 | `apps/client/src/pages/setup/StepOutlets.tsx:37` |
| 68 | `apps/client/src/pages/setup/StepReview.tsx:108` |
| 69 | `apps/client/src/pages/setup/StepReview.tsx:138` |
| 70 | `apps/client/src/pages/setup/StepReview.tsx:139` |
| 71 | `apps/client/src/pages/setup/StepReview.tsx:144` |
| 72 | `apps/client/src/pages/setup/StepWelcome.tsx:16` |
| 73 | `apps/client/src/pages/setup/StepWelcome.tsx:17` |
| 74 | `apps/client/src/pages/setup/StepWelcome.tsx:26` |
| 75 | `apps/client/src/pages/setup/StepWelcome.tsx:27` |
| 76 | `apps/client/src/pages/setup/StepWelcome.tsx:37` |
| 77 | `apps/client/src/pages/setup/StepWelcome.tsx:38` |
| 78 | `apps/client/src/pages/setup/StepWelcome.tsx:53` |
| 79 | `apps/client/src/pages/setup/progressText.ts:18` |
| 80 | `apps/client/src/pages/setup/progressText.ts:20` |
| 81 | `apps/client/src/pages/setup/progressText.ts:27` |
| 82 | `apps/client/src/pages/setup/progressText.ts:30` |
| 83 | `apps/client/src/pages/setup/progressText.ts:36` |
| 84 | `apps/client/src/pages/setup/progressText.ts:37` |
| 85 | `apps/client/src/pages/setup/progressText.ts:38` |
| 86 | `apps/client/src/pages/sources/OutletCheck.tsx:17` |
| 87 | `apps/client/src/pages/Setup.tsx:155` |
| 88 | `apps/client/src/pages/alerts/AlertsSheet.tsx:10` |
| 89 | `apps/client/src/pages/alerts/AlertsSheet.tsx:15` |
| 90 | `apps/client/src/pages/alerts/AlertsSheet.tsx:112` |
| 91 | `apps/client/src/pages/alerts/DeviceOffer.tsx:35` |
| 92 | `apps/client/src/pages/alerts/DeviceOffer.tsx:37` |
| 93 | `apps/client/src/ereader/EreaderSwitch.tsx:6` |
| 94 | `apps/client/src/gmail/SyncNotice.tsx:27` |
| 95 | `apps/client/src/gmail/SyncNotice.tsx:33` |
| 96 | `apps/client/src/gmail/SyncNotice.tsx:34` |
| 97 | `apps/client/src/nav/origin.ts:33` |
| 98 | `apps/client/src/pages/Feed.tsx:317` |
| 99 | `apps/client/src/pages/Feed.tsx:358` |
| 100 | `apps/client/src/pages/Feed.tsx:481` |
| 101 | `apps/client/src/pages/Feed.tsx:613` |
| 102 | `apps/client/src/pages/Feed.tsx:633` |
| 103 | `apps/client/src/pages/Feed.tsx:635` |
| 104 | `apps/client/src/pages/Feed.tsx:636` |
| 105 | `apps/client/src/pages/Feed.tsx:686` |
| 106 | `apps/client/src/pages/FeedStates.tsx:21` |
| 107 | `apps/client/src/pages/FeedStates.tsx:43` |
| 108 | `apps/client/src/pages/FeedStates.tsx:46` |
| 109 | `apps/client/src/pages/FeedStates.tsx:47` |
| 110 | `apps/client/src/pages/FeedStates.tsx:51` |
| 111 | `apps/client/src/pages/FeedStates.tsx:64` |
| 112 | `apps/client/src/pages/FeedStates.tsx:65` |
| 113 | `apps/client/src/pages/FeedStates.tsx:74` |
| 114 | `apps/client/src/pages/FeedStates.tsx:75` |
| 115 | `apps/client/src/pages/FeedStates.tsx:87` |
| 116 | `apps/client/src/pages/ItemMenu.tsx:80` |
| 117 | `apps/client/src/pages/ItemMenu.tsx:131` |
| 118 | `apps/client/src/pages/SourceFilter.tsx:109` |
| 119 | `apps/client/src/pages/SourceFilter.tsx:142` |
| 120 | `apps/client/src/pages/SourceFilter.tsx:233` |
| 121 | `apps/client/src/pages/SourceFilter.tsx:243` |
| 122 | `apps/client/src/senders/SendersBanner.tsx:26` |
| 123 | `apps/client/src/shell/AppShell.tsx:23` |
| 124 | `apps/client/src/pages/SourceFilter.tsx:230` |
| 125 | `apps/client/src/shell/AppShell.tsx:22` |
| 126 | `apps/client/src/feed/publicLink.ts:6` |
| 127 | `apps/client/src/feed/publicLink.ts:7` |
| 128 | `apps/client/src/feed/publicLink.ts:8` |
| 129 | `apps/client/src/gmail/approvalFetch/body.ts:26 | services/gmail/newsletters/src/news_reader_gmail_newsletters/build.py:31` |
| 130 | `apps/client/src/pages/Letter.tsx:95` |
| 131 | `apps/client/src/pages/Letter.tsx:97` |
| 132 | `apps/client/src/pages/Letter.tsx:430` |
| 133 | `apps/client/src/pages/Letter.tsx:570` |
| 134 | `apps/client/src/pages/Letter.tsx:571` |
| 135 | `apps/client/src/pages/Letter.tsx:696` |
| 136 | `apps/client/src/pages/StopFollowing.tsx:16` |
| 137 | `apps/client/src/pages/StopFollowing.tsx:21` |
| 138 | `apps/client/src/pages/StopFollowing.tsx:22` |
| 139 | `apps/client/src/pages/StopFollowing.tsx:54` |
| 140 | `apps/client/src/feed/newsletterHtml.ts:214` |
| 141 | `apps/client/src/data/collectionsApi.ts:35` |
| 142 | `apps/client/src/data/collectionsApi.ts:69` |
| 143 | `apps/client/src/data/collectionsApi.ts:70` |
| 144 | `apps/client/src/pages/CollectionMenu.tsx:62` |
| 145 | `apps/client/src/pages/CollectionMenu.tsx:64` |
| 146 | `apps/client/src/pages/CollectionMenu.tsx:65` |
| 147 | `apps/client/src/pages/CollectionName.tsx:5` |
| 148 | `apps/client/src/pages/CollectionName.tsx:6` |
| 149 | `apps/client/src/pages/CollectionPicker.tsx:7` |
| 150 | `apps/client/src/pages/CollectionPicker.tsx:8` |
| 151 | `apps/client/src/pages/CollectionPicker.tsx:9` |
| 152 | `apps/client/src/pages/PickSaved.tsx:44` |
| 153 | `apps/client/src/pages/PickSaved.tsx:60` |
| 154 | `apps/client/src/pages/Saved.tsx:36` |
| 155 | `apps/client/src/pages/Saved.tsx:40` |
| 156 | `apps/client/src/pages/Saved.tsx:44` |
| 157 | `apps/client/src/pages/Saved.tsx:53` |
| 158 | `apps/client/src/pages/Saved.tsx:54` |
| 159 | `apps/client/src/pages/Saved.tsx:289` |
| 160 | `apps/client/src/pages/Saved.tsx:305` |
| 161 | `apps/client/src/pages/Saved.tsx:350` |
| 162 | `apps/client/src/pages/Saved.tsx:370` |
| 163 | `apps/client/src/pages/Saved.tsx:485` |
| 164 | `apps/client/src/pages/SavedHome.tsx:18` |
| 165 | `apps/client/src/pages/SavedHome.tsx:28` |
| 166 | `apps/client/src/pages/SavedHome.tsx:114` |
| 167 | `apps/client/src/pages/SavedHome.tsx:130` |
| 168 | `apps/client/src/pages/UnsaveKept.tsx:36` |
| 169 | `apps/client/src/pages/useFiling.tsx:14` |
| 170 | `apps/client/src/data/catalogueApi.ts:50` |
| 171 | `apps/client/src/data/catalogueApi.ts:54` |
| 172 | `apps/client/src/data/catalogueApi.ts:56` |
| 173 | `apps/client/src/data/catalogueApi.ts:61 | apps/client/src/pages/Sources.tsx:22 | apps/client/src/pages/sources/useFollow.ts:4` |
| 174 | `apps/client/src/data/catalogueApi.ts:68` |
| 175 | `apps/client/src/data/catalogueApi.ts:74` |
| 176 | `apps/client/src/data/catalogueApi.ts:76` |
| 177 | `apps/client/src/data/catalogueApi.ts:79` |
| 178 | `apps/client/src/data/catalogueApi.ts:81` |
| 179 | `apps/client/src/data/catalogueApi.ts:83 | apps/client/src/data/catalogueApi.ts:140` |
| 180 | `apps/client/src/data/catalogueApi.ts:85` |
| 181 | `apps/client/src/data/outletRequest.ts:56` |
| 182 | `apps/client/src/data/outletRequest.ts:60` |
| 183 | `apps/client/src/data/outletRequest.ts:61` |
| 184 | `apps/client/src/data/outletRequest.ts:65` |
| 185 | `apps/client/src/pages/Sources.tsx:155 | apps/client/src/pages/sources/useFollow.ts:48` |
| 186 | `apps/client/src/pages/Sources.tsx:178` |
| 187 | `apps/client/src/pages/Sources.tsx:178 | apps/client/src/pages/sources/Discover.tsx:87 | apps/client/src/pages/sources/NewsletterReview.tsx:157` |
| 188 | `apps/client/src/pages/Sources.tsx:234` |
| 189 | `apps/client/src/pages/Sources.tsx:271` |
| 190 | `apps/client/src/pages/Sources.tsx:272` |
| 191 | `apps/client/src/pages/Sources.tsx:288 | apps/client/src/pages/sources/useFollow.ts:48` |
| 192 | `apps/client/src/pages/sources/Discover.tsx:87` |
| 193 | `apps/client/src/pages/sources/Discover.tsx:92` |
| 194 | `apps/client/src/pages/sources/Discover.tsx:93 | apps/client/src/pages/sources/Discover.tsx:144` |
| 195 | `apps/client/src/pages/sources/Discover.tsx:106` |
| 196 | `apps/client/src/pages/sources/Discover.tsx:119` |
| 197 | `apps/client/src/pages/sources/Discover.tsx:123` |
| 198 | `apps/client/src/pages/sources/Discover.tsx:124` |
| 199 | `apps/client/src/pages/sources/Discover.tsx:173 | apps/client/src/pages/sources/OutletPreview.tsx:127` |
| 200 | `apps/client/src/pages/sources/NewsletterReview.tsx:90` |
| 201 | `apps/client/src/pages/sources/NewsletterReview.tsx:133` |
| 202 | `apps/client/src/pages/sources/NewsletterReview.tsx:153` |
| 203 | `apps/client/src/pages/sources/NewsletterReview.tsx:156` |
| 204 | `apps/client/src/pages/sources/NewsletterReview.tsx:164` |
| 205 | `apps/client/src/pages/sources/NewsletterReview.tsx:191` |
| 206 | `apps/client/src/pages/sources/OutletCard.tsx:40` |
| 207 | `apps/client/src/pages/sources/OutletCard.tsx:56` |
| 208 | `apps/client/src/pages/sources/OutletCard.tsx:57 | apps/client/src/pages/sources/OutletPreview.tsx:89` |
| 209 | `apps/client/src/pages/sources/OutletCard.tsx:93` |
| 210 | `apps/client/src/pages/sources/OutletPreview.tsx:72` |
| 211 | `apps/client/src/pages/sources/OutletPreview.tsx:73` |
| 212 | `apps/client/src/pages/sources/OutletPreview.tsx:87` |
| 213 | `apps/client/src/pages/sources/OutletPreview.tsx:93` |
| 214 | `apps/client/src/pages/sources/RequestOutlet.tsx:77` |
| 215 | `apps/client/src/pages/sources/RequestOutlet.tsx:104` |
| 216 | `apps/client/src/pages/sources/RequestOutlet.tsx:140` |
| 217 | `apps/client/src/pages/Senders.tsx:101` |
| 218 | `apps/client/src/pages/Senders.tsx:102` |
| 219 | `apps/client/src/pages/Senders.tsx:121` |
| 220 | `apps/client/src/pages/Senders.tsx:124` |
| 221 | `apps/client/src/pages/Senders.tsx:125` |
| 222 | `apps/client/src/pages/Senders.tsx:151` |
| 223 | `apps/client/src/pages/Senders.tsx:153` |
| 224 | `apps/client/src/pages/Senders.tsx:153` |
| 225 | `apps/client/src/pages/Senders.tsx:211` |
| 226 | `apps/client/src/pages/Senders.tsx:233` |
| 227 | `apps/client/src/pages/Senders.tsx:239` |
| 228 | `apps/client/src/pages/Senders.tsx:256` |
| 229 | `apps/client/src/pages/Senders.tsx:261` |
| 230 | `apps/client/src/pages/Senders.tsx:263` |
| 231 | `apps/client/src/pages/Senders.tsx:310` |
| 232 | `apps/client/src/pages/Senders.tsx:348` |
| 233 | `apps/client/src/pages/Senders.tsx:373` |
| 234 | `apps/client/src/pages/Senders.tsx:396` |
| 235 | `apps/client/src/pages/Senders.tsx:557` |
| 236 | `apps/client/src/pages/Senders.tsx:603` |
| 237 | `apps/client/src/pages/Senders.tsx:605` |
| 238 | `apps/client/src/pages/Senders.tsx:631` |
| 239 | `apps/client/src/pages/Senders.tsx:652` |
| 240 | `apps/client/src/pages/Senders.tsx:660` |
| 241 | `apps/client/src/pages/Senders.tsx:672` |
| 242 | `apps/client/src/pages/Senders.tsx:726` |
| 243 | `apps/client/src/senders/SenderPreviews.tsx:16` |
| 244 | `apps/client/src/senders/SenderPreviews.tsx:59` |
| 245 | `apps/client/src/senders/SenderPreviews.tsx:96` |
| 246 | `apps/client/src/senders/SenderPreviews.tsx:101` |
| 247 | `apps/client/src/senders/SenderPreviews.tsx:135` |
| 248 | `apps/client/src/senders/useSenders.ts:58` |
| 249 | `apps/client/src/senders/useSenders.ts:60` |
| 250 | `apps/client/src/senders/useSenders.ts:66` |
| 251 | `apps/client/src/senders/useSenders.ts:67` |
| 252 | `apps/client/src/senders/useSenders.ts:69` |
| 253 | `apps/client/src/senders/useSenders.ts:72` |
| 254 | `apps/client/src/senders/useSenders.ts:266` |
| 255 | `apps/client/src/senders/useSenders.ts:267` |
| 256 | `apps/client/src/pages/Senders.tsx:255` |
| 257 | `apps/client/src/pages/SettingsGmail.tsx:25` |
| 258 | `apps/client/src/pages/SettingsGmail.tsx:30` |
| 259 | `apps/client/src/pages/SettingsGmail.tsx:46` |
| 260 | `apps/client/src/pages/SettingsGmail.tsx:60` |
| 261 | `apps/client/src/pages/alerts/AlertsControls.tsx:75` |
| 262 | `apps/client/src/pages/alerts/AlertsControls.tsx:82` |
| 263 | `apps/client/src/pages/alerts/AlertsControls.tsx:83` |
| 264 | `apps/client/src/pages/alerts/AlertsControls.tsx:94` |
| 265 | `apps/client/src/pages/alerts/AlertsControls.tsx:95` |
| 266 | `apps/client/src/pages/alerts/AlertsControls.tsx:101` |
| 267 | `apps/client/src/pages/alerts/AlertsControls.tsx:122` |
| 268 | `apps/client/src/pages/alerts/AlertsControls.tsx:123` |
| 269 | `apps/client/src/pages/alerts/notes.ts:26` |
| 270 | `apps/client/src/pages/alerts/notes.ts:27` |
| 271 | `apps/client/src/pages/alerts/notes.ts:28` |
| 272 | `apps/client/src/pages/alerts/notes.ts:29` |
| 273 | `apps/client/src/pages/alerts/notes.ts:30` |
| 274 | `apps/client/src/pages/alerts/notes.ts:35` |
| 275 | `apps/client/src/pages/alerts/notes.ts:36` |
| 276 | `apps/client/src/pages/alerts/notes.ts:43` |
| 277 | `apps/client/src/pages/alerts/notes.ts:46` |
| 278 | `apps/client/src/pages/alerts/notes.ts:49` |
| 279 | `apps/client/src/pages/alerts/notes.ts:52` |
| 280 | `apps/client/src/pages/alerts/notes.ts:55` |
| 281 | `apps/client/src/pages/alerts/notes.ts:62` |
| 282 | `apps/client/src/pages/settings/SettingsAccount.tsx:37` |
| 283 | `apps/client/src/pages/settings/SettingsDisplay.tsx:6` |
| 284 | `apps/client/src/pages/settings/SettingsDisplay.tsx:13` |
| 285 | `apps/client/src/pages/settings/SettingsDisplay.tsx:31` |
| 286 | `apps/client/src/pages/settings/SettingsNotifications.tsx:34` |
| 287 | `apps/client/src/pages/settings/SettingsNotifications.tsx:53` |
| 288 | `apps/client/src/pages/settings/SettingsSetup.tsx:13` |
| 289 | `apps/client/src/pages/settings/SettingsTextSize.tsx:16` |
| 290 | `apps/client/src/pages/settings/SettingsTextSize.tsx:17` |
| 291 | `apps/client/src/pages/SharedLetter.tsx:15` |
| 292 | `apps/client/src/pages/SharedLetter.tsx:16` |
| 293 | `apps/client/src/pages/SharedLetter.tsx:17` |
| 294 | `apps/client/src/pages/SharedLetter.tsx:18` |
| 295 | `apps/client/src/pages/SharedLetter.tsx:165` |
| 296 | `apps/client/src/pages/Privacy.tsx:14` |
| 297 | `apps/client/src/pages/Privacy.tsx:15` |
| 298 | `apps/client/src/pages/Privacy.tsx:21` |
| 299 | `apps/client/src/pages/Privacy.tsx:25` |
| 300 | `apps/client/src/pages/Privacy.tsx:31` |
| 301 | `apps/client/src/pages/Privacy.tsx:41` |
| 302 | `apps/client/src/pages/Privacy.tsx:42` |
| 303 | `apps/client/src/pages/Privacy.tsx:47` |
| 304 | `apps/client/src/pages/Privacy.tsx:55` |
| 305 | `apps/client/src/pages/Privacy.tsx:66` |
| 306 | `apps/client/src/pages/Privacy.tsx:77` |
| 307 | `apps/client/src/pages/Privacy.tsx:78` |
| 308 | `apps/client/src/pages/Privacy.tsx:85` |
| 309 | `apps/client/src/pages/Privacy.tsx:86` |
| 310 | `apps/client/src/alerts/useDesktopAlerts.ts:12 | apps/client/src/pwa/swAlerts.ts:30 | services/alerts/src/news_reader_alerts/message.py:19` |
| 311 | `apps/client/src/pwa/swAlerts.ts:10` |
| 312 | `packages/invite-edge/src/email.ts:8` |
| 313 | `packages/invite-edge/src/email.ts:37` |
| 314 | `packages/invite-edge/src/email.ts:39` |
| 315 | `packages/invite-edge/src/email.ts:40` |
| 316 | `supabase/templates/confirmation.html:1` |
| 317 | `supabase/templates/confirmation.html:3` |
| 318 | `supabase/templates/confirmation.html:6 | supabase/templates/magic_link.html:6` |
| 319 | `supabase/templates/confirmation.html:9 | supabase/templates/magic_link.html:9` |
| 320 | `supabase/templates/magic_link.html:3` |
| 321 | `apps/client/src/data/adminApi.ts:163 | apps/client/src/data/invitations.ts:56` |
| 322 | `apps/client/src/data/adminApi.ts:166` |
| 323 | `apps/client/src/data/adminApi.ts:167` |
| 324 | `apps/client/src/data/adminApi.ts:168 | apps/client/src/data/invitations.ts:50` |
| 325 | `apps/client/src/data/adminApi.ts:174 | apps/client/src/pages/admin/AddOutlet.tsx:25 | apps/client/src/pages/admin/OutletDetail.tsx:15` |
| 326 | `apps/client/src/data/bluesky.ts:40` |
| 327 | `apps/client/src/data/bluesky.ts:41` |
| 328 | `apps/client/src/data/bluesky.ts:42` |
| 329 | `apps/client/src/data/bluesky.ts:43` |
| 330 | `apps/client/src/data/invitations.ts:42` |
| 331 | `apps/client/src/data/invitations.ts:44` |
| 332 | `apps/client/src/data/invitations.ts:46` |
| 333 | `apps/client/src/data/invitations.ts:48` |
| 334 | `apps/client/src/data/invitations.ts:52` |
| 335 | `apps/client/src/data/invitations.ts:54` |
| 336 | `apps/client/src/data/invitations.ts:62` |
| 337 | `apps/client/src/data/invitations.ts:64` |
| 338 | `apps/client/src/data/invitations.ts:66` |
| 339 | `apps/client/src/pages/admin/AccountProfile.tsx:97` |
| 340 | `apps/client/src/pages/admin/AccountProfile.tsx:105` |
| 341 | `apps/client/src/pages/admin/AccountProfile.tsx:112` |
| 342 | `apps/client/src/pages/admin/AccountProfile.tsx:127` |
| 343 | `apps/client/src/pages/admin/AccountProfile.tsx:142` |
| 344 | `apps/client/src/pages/admin/AccountResults.tsx:46` |
| 345 | `apps/client/src/pages/admin/AddOutlet.tsx:27 | apps/client/src/pages/admin/OutletDetail.tsx:82` |
| 346 | `apps/client/src/pages/admin/AddOutlet.tsx:225` |
| 347 | `apps/client/src/pages/admin/AddOutlet.tsx:226` |
| 348 | `apps/client/src/pages/admin/AddOutlet.tsx:278` |
| 349 | `apps/client/src/pages/admin/AddOutlet.tsx:283` |
| 350 | `apps/client/src/pages/admin/AddOutlet.tsx:301` |
| 351 | `apps/client/src/pages/admin/AddOutlet.tsx:361` |
| 352 | `apps/client/src/pages/admin/AddOutlet.tsx:372` |
| 353 | `apps/client/src/pages/admin/AddOutlet.tsx:374` |
| 354 | `apps/client/src/pages/admin/AddOutlet.tsx:380` |
| 355 | `apps/client/src/pages/admin/AddOutlet.tsx:400` |
| 356 | `apps/client/src/pages/admin/AddOutlet.tsx:403` |
| 357 | `apps/client/src/pages/admin/AddOutlet.tsx:404` |
| 358 | `apps/client/src/pages/admin/AddOutlet.tsx:427` |
| 359 | `apps/client/src/pages/admin/EditOutlet.tsx:109 | apps/client/src/pages/admin/OutletDetail.tsx:198 | supabase/migrations/20261215130000_admin_section.sql:174` |
| 360 | `apps/client/src/pages/admin/ErrorDetail.tsx:44` |
| 361 | `apps/client/src/pages/admin/Failed.tsx:9` |
| 362 | `apps/client/src/pages/admin/Invitations.tsx:42` |
| 363 | `apps/client/src/pages/admin/Invitations.tsx:43` |
| 364 | `apps/client/src/pages/admin/Invitations.tsx:61` |
| 365 | `apps/client/src/pages/admin/Invitations.tsx:81` |
| 366 | `apps/client/src/pages/admin/Invitations.tsx:160` |
| 367 | `apps/client/src/pages/admin/Invitations.tsx:161` |
| 368 | `apps/client/src/pages/admin/Invitations.tsx:164` |
| 369 | `apps/client/src/pages/admin/Invitations.tsx:181` |
| 370 | `apps/client/src/pages/admin/Invitations.tsx:182` |
| 371 | `apps/client/src/pages/admin/Invitations.tsx:190` |
| 372 | `apps/client/src/pages/admin/Invitations.tsx:200` |
| 373 | `apps/client/src/pages/admin/InviteSheet.tsx:64` |
| 374 | `apps/client/src/pages/admin/OutletDetail.tsx:57` |
| 375 | `apps/client/src/pages/admin/OutletDetail.tsx:67` |
| 376 | `apps/client/src/pages/admin/OutletDetail.tsx:90` |
| 377 | `apps/client/src/pages/admin/OutletDetail.tsx:103` |
| 378 | `apps/client/src/pages/admin/OutletDetail.tsx:109` |
| 379 | `apps/client/src/pages/admin/OutletDetail.tsx:115` |
| 380 | `apps/client/src/pages/admin/OutletDetail.tsx:126` |
| 381 | `apps/client/src/pages/admin/OutletDetail.tsx:209` |
| 382 | `apps/client/src/pages/admin/OutletDetail.tsx:223` |
| 383 | `apps/client/src/pages/admin/OutletDetail.tsx:264` |
| 384 | `apps/client/src/pages/admin/OutletDetail.tsx:285` |
| 385 | `apps/client/src/pages/admin/OutletDetail.tsx:298` |
| 386 | `apps/client/src/pages/admin/OutletDetail.tsx:310` |
| 387 | `apps/client/src/pages/admin/OutletDetail.tsx:313` |
| 388 | `apps/client/src/pages/admin/OutletsTab.tsx:66` |
| 389 | `apps/client/src/pages/admin/OutletsTab.tsx:68` |
| 390 | `apps/client/src/pages/admin/OutletsTab.tsx:72` |
| 391 | `apps/client/src/pages/admin/RequestsList.tsx:20` |
| 392 | `apps/client/src/pages/admin/RequestsList.tsx:27` |
| 393 | `apps/client/src/pages/admin/RequestsTab.tsx:38` |
| 394 | `apps/client/src/pages/admin/RequestsTab.tsx:50` |
| 395 | `apps/client/src/pages/admin/RunDetail.tsx:85` |
| 396 | `apps/client/src/pages/admin/RunDetail.tsx:90` |
| 397 | `apps/client/src/pages/admin/RunsTab.tsx:57` |
| 398 | `apps/client/src/pages/admin/RunsTab.tsx:59` |
| 399 | `apps/client/src/pages/admin/RunsTab.tsx:100` |
| 400 | `apps/client/src/pages/admin/RunsTab.tsx:128` |
| 401 | `apps/client/src/pages/admin/RunsTab.tsx:180` |
| 402 | `apps/client/src/pages/admin/RunsTab.tsx:181` |
| 403 | `apps/client/src/pages/admin/RunsTab.tsx:213` |
| 404 | `apps/client/src/pages/admin/UsersTab.tsx:24` |
| 405 | `apps/client/src/pages/admin/UsersTab.tsx:26` |
| 406 | `apps/client/src/pages/admin/UsersTab.tsx:28` |
| 407 | `apps/client/src/pages/admin/UsersTab.tsx:31` |
| 408 | `apps/client/src/pages/admin/UsersTab.tsx:32` |
| 409 | `apps/client/src/pages/admin/UsersTab.tsx:34` |
| 410 | `apps/client/src/pages/admin/UsersTab.tsx:39` |
| 411 | `apps/client/src/pages/admin/UsersTab.tsx:45` |
| 412 | `apps/client/src/pages/admin/UsersTab.tsx:47` |
| 413 | `apps/client/src/pages/admin/UsersTab.tsx:52` |
| 414 | `apps/client/src/pages/admin/UsersTab.tsx:157` |
| 415 | `apps/client/src/pages/admin/UsersTab.tsx:170` |
| 416 | `apps/client/src/pages/admin/Verification.tsx:42` |
| 417 | `apps/client/src/pages/admin/format.ts:10` |
| 418 | `apps/client/src/pages/admin/format.ts:22` |
| 419 | `apps/client/src/pages/admin/format.ts:23 | apps/client/src/pages/admin/format.ts:68` |
| 420 | `apps/client/src/pages/admin/format.ts:47` |
| 421 | `apps/client/src/pages/admin/format.ts:58` |
| 422 | `apps/client/src/pages/admin/format.ts:61` |
| 423 | `apps/client/src/pages/admin/format.ts:69` |
| 424 | `apps/client/src/pages/admin/format.ts:70` |
| 425 | `apps/client/src/pages/admin/format.ts:80` |
| 426 | `apps/client/src/pages/admin/format.ts:96` |
| 427 | `apps/client/src/pages/admin/format.ts:97` |
| 428 | `supabase/migrations/20261215130000_admin_section.sql:156` |
| 429 | `supabase/migrations/20261215130000_admin_section.sql:160` |
| 430 | `supabase/migrations/20261215130000_admin_section.sql:163` |
| 431 | `supabase/migrations/20261215130000_admin_section.sql:215` |
| 432 | `supabase/migrations/20261215130000_admin_section.sql:248` |
| 433 | `supabase/migrations/20261215130000_admin_section.sql:389` |
| 434 | `supabase/migrations/20261215130000_admin_section.sql:414` |
| 435 | `supabase/migrations/20261215130000_admin_section.sql:470` |
