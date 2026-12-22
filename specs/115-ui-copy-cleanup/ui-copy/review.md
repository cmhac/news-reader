# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

388 lines, 3981 words before and 2871 after. `[…]` is a value filled in by the app.

## What was checked

- Each line marked accuracy in copy-decisions.md was checked against the code that reads Gmail, stores, saves and deletes newsletters, and orders the feed.

## apps/client/index.html

| Before | After | Decision |
| --- | --- | --- |
| News reader: the news outlets you follow and the newsletters you choose, in one list, newest first. Stories open at the publisher. | The news outlets you follow and the newsletters you choose, in one feed. Stories open at the publisher. | shorten (length: search results and install prompts show a full description of the app) |

## apps/client/public/manifest.webmanifest

| Before | After | Decision |
| --- | --- | --- |
| News reader: the news outlets you follow and the newsletters you choose, in one list, newest first. Stories open at the publisher. | The news outlets you follow and the newsletters you choose, in one feed. Stories open at the publisher. | shorten (length: search results and install prompts show a full description of the app) |

## apps/client/src/auth/google.ts

| Before | After | Decision |
| --- | --- | --- |
| Could not start Google sign-in. | Couldn’t start Google sign-in. Try again. | reword |
| Could not start connecting Gmail. | Couldn’t connect Gmail. Try again. | shorten |
| That code didn’t work. Check it, or send a new email and use the newest code. | That code didn’t work. Check it, or use the code in your newest email. | shorten |
| No connection. Check your internet, then try again. | You’re offline. Connect to the internet and try again. | reword |
| Too many links were asked for. Wait a few minutes, then try again. | Too many emails requested. Wait a few minutes, then try again. | shorten |
| Could not disconnect Gmail. | Couldn’t disconnect Gmail. Try again. | reword |
| Google did not allow Gmail access. Gmail was not connected. | Gmail wasn’t connected because Google didn’t allow access | shorten |
| Gmail permission was not granted. Gmail was not connected. | Gmail wasn’t connected because permission wasn’t given | shorten |
| Google did not share an address. Gmail was not connected. | Gmail wasn’t connected because Google didn’t share an address | shorten |
| Saving the connection failed. Gmail was not connected. | Couldn’t connect Gmail. Try again. | shorten |
| Gmail permission was declined. Gmail was not connected. | Gmail wasn’t connected because permission was declined | shorten |
| Sign-in did not complete. Try again. | Couldn’t sign you in. Try again. | reword |

## apps/client/src/auth/inviteOnly.ts

| Before | After | Decision |
| --- | --- | --- |
| Your invitation is for […]. There’s no invitation for […], so no account was made and no email was sent. Use […] instead. | Your invitation is for […], not […]. Use the invited address to sign in. | shorten |
| Your invitation is for […]. You picked the Google account […], so no account was made. Continue with Google again and choose […], or use the sign-in email. | Your invitation is for […], but you chose […]. Continue with Google again and choose the invited address, or sign in by email. | shorten (length: names both addresses and the two ways to sign in) |
| News reader is invite-only for now. The invitation for […] was cancelled or has expired. Ask the person who invited you to send a new one. | Your invitation for […] was cancelled or has expired. Ask the person who invited you for a new one. | shorten (length: says why sign-up is refused and what to do) |
| News reader is invite-only for now. There’s no invitation for […], so […]. If someone told you about the app, ask them to invite you. | News reader is invite-only, and there’s no invitation for […]. Ask someone who uses it to invite you. | shorten (length: says why sign-up is refused and what to do) |
| no account was made |  | delete |
| no account was made and no email was sent |  | delete |
| Gmail has to be […]. You picked […]. The app connects only the Gmail account with your own address. Nothing from […] was kept. | You chose […]. Connect […] instead, the address you sign in with. Nothing from […] was kept. | shorten (length: names both addresses and says nothing from the wrong Gmail was kept) |
| You picked […]. Connect the Gmail account for […], or skip this step for now. | You chose […]. Connect […], or skip this step. | shorten |

## apps/client/src/auth/useConnection.ts

| Before | After | Decision |
| --- | --- | --- |
| That link is no longer valid. Ask for a new one below. | That link no longer works. Get a new one below. | shorten |
| Open the link on the device where you asked for it. | Open the link on the device where you asked for it | reword |
| Sign-in did not complete. Try again. | Couldn’t sign you in. Try again. | reword |
| Gmail sync is on. Your newsletters get the label within about 10 minutes, older ones included. | Gmail sync is on. Your newsletters, including older ones, get the label within about 10 minutes. | reword (length: says older newsletters are labelled too, and when) |
| Gmail syncing was not turned on. Newsletters keep arriving as before. | Gmail sync is still off. Newsletters still arrive here. | shorten |
| Gmail connected: […]. | Gmail connected: […] | reword |
| Gmail disconnected. Stored credential and newsletters removed. | Gmail disconnected and newsletters deleted | shorten |

## apps/client/src/data/adminApi.ts

| Before | After | Decision |
| --- | --- | --- |
| Could not reach the server. Nothing changed. Try again. | Couldn’t connect. Nothing changed. Try again. | shorten |
| Only the owner can change who is an administrator. | Only the owner can change admins | shorten |
| Administrators cannot be suspended or deleted. | Admins can’t be suspended or deleted | reword |
| Only an administrator can do that. | Only an admin can do that | reword |
| That did not work. Nothing changed. Try again. | That didn’t work. Nothing changed. Try again. | shorten |

## apps/client/src/data/bluesky.ts

| Before | After | Decision |
| --- | --- | --- |
| Type a Bluesky handle. | Enter a Bluesky handle | reword |
| Bluesky has no account with that handle. | No Bluesky account has that handle | shorten |
| That handle points at an account that does not name it back. | That handle points to an account that uses a different handle | shorten |
| Bluesky could not be reached. Try again in a minute. | Couldn’t reach Bluesky. Try again. | shorten |

## apps/client/src/data/catalogueApi.ts

| Before | After | Decision |
| --- | --- | --- |
| Could not reach the server. Try again. | Couldn’t save. Try again. | shorten |
| Only an administrator can change sources. | Only an admin can change sources | reword |
| That account is no longer listed. | That account is no longer listed | reword |
| The change was not saved. Try again. | Couldn’t save. Try again. | shorten |
| The request was not sent. Check your connection and try again; what you typed is kept. | Couldn’t send your request. Try again. | shorten |
| You already asked for […]. We’ll answer that one first. | You already asked for […] | shorten |
| […] Nothing was sent. |  | delete |
| You have 10 requests waiting. Wait for an answer before asking for more. | You have 10 requests waiting. You can ask for more once one is answered. | reword |
| Type the outlet’s name and website, such as houstonchronicle.com. | Enter the outlet’s name and website | shorten |
| You are signed out. Sign in again. | You’re signed out. Sign in again. | shorten |
| The request was not sent. Try again; what you typed is kept. | Couldn’t send your request. Try again. | shorten |

## apps/client/src/data/collectionsApi.ts

| Before | After | Decision |
| --- | --- | --- |
| You already have a collection called […]. | You already have a collection called […] | reword |
| Give the collection a name. | Enter a name | shorten |
| Use […] characters or fewer. | Use […] characters or fewer | reword |
| The collection was not made | Couldn’t save. Try again. | shorten |

## apps/client/src/data/invitations.ts

| Before | After | Decision |
| --- | --- | --- |
| Enter a full email address, like name@example.com. | Enter a full email address, like name@example.com | reword |
| […] already has an account. Nothing was sent. | […] already has an account | shorten |
| […] already has an invitation. Use Resend on it instead. | […] is already invited. Use Resend instead. | shorten |
| That invitation is no longer open. Nothing was sent. | That invitation is no longer open | shorten |
| Only an administrator can do that. | Only an admin can do that | reword |
| Only the owner can turn invite-only on or off. | Only the owner can turn invite-only on or off | reword |
| You were signed out. Sign in again and retry. | You’re signed out. Sign in again. | shorten |
| Could not reach the server. Nothing changed. Try again. | Couldn’t connect. Nothing changed. Try again. | shorten |
| Invitation sent to […]. | Invitation sent to […] | reword |
| Too many emails were sent in the last hour. The invitation for […] is saved; Resend it later. | Invitation saved, but not emailed. Too many emails were sent this hour, so use Resend later. | shorten (length: says what was saved, why the email failed and what to do) |
| Couldn’t reach the email service. The invitation for […] is saved; Resend it. | Invitation saved, but not emailed. Use Resend to try again. | shorten |

## apps/client/src/data/outletRequest.ts

| Before | After | Decision |
| --- | --- | --- |
| Type the outlet’s website, such as houstonchronicle.com. | Enter a website, such as houstonchronicle.com | shorten |
| Type the outlet’s name. | Enter the outlet’s name | reword |
| Keep the name under […] characters. | Use […] characters or fewer | shorten |
| Keep the note under […] characters. | Use […] characters or fewer | shorten |

## apps/client/src/ereader/EreaderSwitch.tsx

| Before | After | Decision |
| --- | --- | --- |
| E-reader mode is on: this looks like an e-ink screen. | E-reader mode is on for this e-ink screen | shorten |

## apps/client/src/feed/newsletterHtml.ts

| Before | After | Decision |
| --- | --- | --- |
| Remote image hidden: […] | Image hidden: […] | shorten |
| Remote image hidden | Image hidden | shorten |

## apps/client/src/feed/publicLink.ts

| Before | After | Decision |
| --- | --- | --- |
| Could not share the link. | Couldn’t share the link. Try again. | reword |
| Public link turned off. | Public link turned off | reword |

## apps/client/src/gmail/SyncNotice.tsx

| Before | After | Decision |
| --- | --- | --- |
| Label your newsletters “[…]” in Gmail, and mark them read there as they arrive. They stay unread here until you read them. Google asks once. | Label newsletters “[…]” in Gmail and mark them read there. They stay unread here until you read them. | shorten (length: says what News reader changes in Gmail before asking for permission) |

## apps/client/src/native/returnHandler.ts

| Before | After | Decision |
| --- | --- | --- |
| No connection. Check your internet, then try again. | You’re offline. Connect to the internet and try again. | reword |

## apps/client/src/pages/CollectionMenu.tsx

| Before | After | Decision |
| --- | --- | --- |
| The collection goes away. Nothing is unsaved. | This collection is empty | shorten |
| The collection goes away. Its 1 item stays saved in All. | Its 1 item stays in Saved | shorten |
| The collection goes away. Its […] items stay saved in All. | Its […] items stay in Saved | shorten |

## apps/client/src/pages/CollectionName.tsx

| Before | After | Decision |
| --- | --- | --- |
| Up to 40 characters. Only you can see your collections. | Up to 40 characters. Only you can see it. | shorten |
| Couldn’t save the name. Check your connection and try again. | Couldn’t save. Try again. | shorten |

## apps/client/src/pages/CollectionPicker.tsx

| Before | After | Decision |
| --- | --- | --- |
| Everything saved stays in All. Tick every collection this belongs in. | No collections yet | shorten |
| Couldn’t change the collection. Check your connection and try again. | Couldn’t save. Try again. | shorten |
| Make your first collection. |  | delete |

## apps/client/src/pages/ExampleFeed.tsx

| Before | After | Decision |
| --- | --- | --- |
| Example feed: sample items, not real stories. A news story, a newsletter and a Bluesky post, newest first. | Sample items, not real stories | shorten |

## apps/client/src/pages/Feed.tsx

| Before | After | Decision |
| --- | --- | --- |
| This link cannot be opened. | Couldn’t open this link | shorten |
| Link copied. | Link copied | reword |
| Could not share the link. | Couldn’t share the link. Try again. | reword |
| That is everything. | No more items | reword |
| […] isn’t in your feed. Its items show only here; choose it in Sources to add it. | You don’t follow […]. Follow it in Sources to add it to your feed. | shorten |

## apps/client/src/pages/FeedStates.tsx

| Before | After | Decision |
| --- | --- | --- |
| Nothing has come in[…]. New items show here when they arrive. | Nothing new since […] | shorten |
| That is everything. |  | delete |
| You haven’t chosen any news outlets yet. |  | delete |
| You haven’t chosen any news outlets or approved any newsletters yet. |  | delete |
| Nothing from […] yet. | Nothing from […] yet | reword |
| The feed did not load. | Couldn’t load your feed | shorten |
| Its newest items will show here when they arrive. |  | delete |
| The server did not answer. Your items are safe. |  | delete |
| You are offline. Loaded items still open; read marks save when you are back. | You’re offline. You can still open loaded items. | shorten |

## apps/client/src/pages/ItemMenu.tsx

| Before | After | Decision |
| --- | --- | --- |
| Long press, right click, the ⋯ button, or the menu key on a focused item. |  | delete |
| Stop following this newsletter |  | delete |

## apps/client/src/pages/Landing.tsx

| Before | After | Decision |
| --- | --- | --- |
| Stories come from outlets’ official Bluesky accounts: the posts where they share their own links. | From outlets’ official Bluesky accounts, where they share their own links | shorten |
| Your newsletters, kept private | Newsletters from your Gmail | reword |
| Connect Gmail with read-only access and approve the senders you want. Only their newsletters are kept, for you alone, plus a short preview while you decide; other mail is never stored. | Connect Gmail and approve the senders you want. News reader keeps only their newsletters, plus a short preview while you decide. Other mail is never stored. | shorten (length: says what is kept from Gmail before the reader connects it) |
| Every story opens on the outlet’s own site, where your subscriptions and sign-ins work. No article text is copied. | Stories open on the outlet’s own site, so your subscriptions work. No article text is copied. | shorten (length: landing page: says subscriptions work and no article text is copied) |
| Your outlets and newsletters, newest first. | Your news outlets and newsletters in one feed | reword |
| One list for the news outlets you follow and the newsletters you choose. No ranking and no algorithm: the newest item is on top, and every story opens at the publisher. |  | delete |

## apps/client/src/pages/Letter.tsx

| Before | After | Decision |
| --- | --- | --- |
| This link cannot be opened. | Couldn’t open this link | shorten |
| Couldn’t save. Check your connection and try again. | Couldn’t save. Try again. | shorten |
| Stop following this newsletter | Stop following | shorten |
| This newsletter is no longer available. | This newsletter is no longer available | reword |
| It may have been removed when Gmail was disconnected. | It may have been deleted when Gmail was disconnected | reword |

## apps/client/src/pages/PickSaved.tsx

| Before | After | Decision |
| --- | --- | --- |
| Nothing is saved yet. |  | delete |

## apps/client/src/pages/Privacy.tsx

| Before | After | Decision |
| --- | --- | --- |
| If you connect Gmail, News reader asks for read-only access to your mailbox. It can never send, change or delete your email. It looks at your incoming messages to find newsletters. Messages that are not newsletters are discarded after the check and are never stored. | If you connect Gmail, News reader asks Google for permission to read and change your mail. Google’s permission also covers sending email, but News reader never sends, deletes or archives anything. It makes only two changes: it adds a “News reader” label to your newsletters and updates whether they’re marked read. It checks your incoming mail to find newsletters. Mail that isn’t a newsletter is discarded after the check and never stored. | reword |
| The first time a sender looks like a newsletter, it waits for your decision. Only newsletters from senders you approve are stored, for you alone. If you reject a sender, its stored newsletters are deleted at once. While a sender waits for your decision, the app keeps the subject, time and first line of up to five of its newest emails so you can review them; they are deleted as soon as you approve or reject the sender. Your Google access credential is stored encrypted and is never shown to anyone, including you. | The first time a sender looks like a newsletter, it waits for your decision. Only newsletters from senders you approve are stored, and only you can see them unless you share one by public link. If you reject a sender, its newsletters are deleted at once, except any you saved. While a sender waits for your decision, News reader keeps the subject, time and first line of up to five of its newest emails so you can review them; they are deleted as soon as you approve or reject the sender. Your Google access credential is stored encrypted and is never shown to anyone, including you. | reword |
| Choose Disconnect Gmail in Settings. This deletes the stored credential, your Gmail connection, your stored newsletters and any email previews immediately. You can also remove access at any time in your Google account settings. | Choose Disconnect Gmail in Settings. This immediately deletes the stored credential, your Gmail connection, your newsletters (including saved ones) and any email previews. You can also remove access at any time in your Google account settings. | reword |

## apps/client/src/pages/Saved.tsx

| Before | After | Decision |
| --- | --- | --- |
| Newsletter deleted. | Newsletter deleted | reword |
| This link cannot be opened. | Couldn’t open this link | shorten |
| […][…] saved […] · most recently saved first | […][…] […] · newest saves first | shorten |
| […] · most recently added first | […] · newest additions first | shorten |
| Add items you already saved, or choose Add to collection from any card’s ⋯ menu. | Add saved items here, or use Add to collection in any ⋯ menu | shorten |
| Removed from […]. | Removed from […] | reword |
| Deleted […]. Its items are still in All. | Deleted […]. Its items are still in Saved. | reword |
| Added […] to […]. | Added […] to […] | reword |
| Could not share the link. | Couldn’t share the link. Try again. | reword |
| Link copied. | Link copied | reword |
| That is everything. | No more items | reword |

## apps/client/src/pages/SavedHome.tsx

| Before | After | Decision |
| --- | --- | --- |
| […] saved […] · […] […] | Nothing saved yet | shorten |
| While reading a newsletter, tap the bookmark next to ⋯ to keep it here. You can also choose Save from the ⋯ menu of a news article or newsletter in the feed. | Tap the bookmark in a newsletter, or choose Save in any ⋯ menu | shorten |
| […] · everything you save |  | delete |
| Group saved items your way |  | delete |

## apps/client/src/pages/Senders.tsx

| Before | After | Decision |
| --- | --- | --- |
| Connect Gmail and the app lists mail that looks like a newsletter here, for you to approve. It only reads; it never sends or deletes mail. | Connect Gmail to add newsletters | shorten |
| Newsletters come from your Gmail. | News reader lists senders that look like newsletters, and you choose which to add. It never sends or deletes your mail. | shorten (length: says what News reader does with Gmail before the reader connects it) |
| Senders did not load. | Couldn’t load senders | shorten |
| Google stopped the Gmail connection. Your decisions still save, but new mail will not arrive until you connect again. | You’re offline. Connect to the internet and try again. | shorten |
| You are offline. Nothing you decided was lost. |  | delete |
| The server did not answer. Nothing you decided was lost. |  | delete |
| Search your senders and Gmail | Search senders and Gmail | shorten |
| Search senders by name or address | Search by name or address | shorten |
| Looking for a newsletter that isn’t here? Type its name or part of its address above. The search also looks at the last 3 months of your Gmail, never Spam or Trash, and keeps nothing about senders you don’t add. | Search also checks the last 3 months of your Gmail | shorten |
| Gmail mail that looks like a newsletter. Until you decide, the app keeps only the subject and first line of a sender’s 5 latest emails. Rejecting a sender deletes them. | Until you decide, News reader keeps only the subject and first line of a sender’s 5 latest emails. Rejecting deletes them. | shorten (length: says what is kept from Gmail and what rejecting deletes) |
| Its stored newsletters | Reconnect Gmail to get new newsletters | reword |
| The app deletes the recent email previews it kept for them. Their mail stays in Gmail; the app just stops asking. You can undo straight after. | This deletes the email previews kept for them. Their mail stays in your Gmail. You can undo this right after. | shorten (length: deletion dialog: says what is deleted, what stays and that it can be undone) |
| […] will be deleted from your feed now. This cannot be undone. You can approve it again later; that brings back only the last 30 days. | This deletes no newsletters, and any you saved stay. If you approve it again, only the last 30 days come back. | new (length: deletion dialog: says what stays and what comes back) |
| Its […] | This deletes its […] from News reader, except any you saved. It can’t be undone. If you approve it again, only the last 30 days come back. | reword (length: deletion dialog: says what is deleted, what stays and that it can’t be undone) |
| No senders waiting. | No senders waiting | reword |
| When Gmail mail looks like a newsletter, its sender shows up here for you to approve or reject. |  | delete |
| No approved senders. | No approved senders | reword |
| Approve a waiting sender to bring its newsletters into your feed. |  | delete |
| No rejected senders. | No rejected senders | reword |
| Approving a rejected sender brings back its newsletters from the last 30 days. | Approving a sender brings back its newsletters from the last 30 days | shorten |
| Counting stored newsletters… | Counting newsletters… | shorten |
| None of your senders match […]. | None of your senders match […] | reword |
| Type at least 2 letters to search your Gmail. | Enter at least 2 letters to search Gmail | shorten |
| Couldn’t search your Gmail. Check your connection and try again. | Couldn’t search your Gmail. Try again. | shorten |
| Google stopped the Gmail connection, so the app can’t search your Gmail. Connect again to search it. | Reconnect Gmail to search it | shorten |
| No senders in the last 3 months of your Gmail match […] […]. Try part of the address, like the word after the @. | No matches in the last 3 months of your Gmail. Try part of the address, like the word after the @. | shorten (length: says how far back the search went and how to search better) |
| Senders you reject show up here, so you can change your mind. | Reject | new |

## apps/client/src/pages/SettingsGmail.tsx

| Before | After | Decision |
| --- | --- | --- |
| Connected: […], since […]. Disconnecting also removes your stored newsletters. | Connected to […] since […] | shorten |
| Google stopped the connection. Connect Gmail again to keep receiving newsletters. | Reconnect Gmail to get new newsletters | shorten |
| The app stops reading your Gmail and deletes your stored newsletters and your sender list. Your Gmail itself is not touched. | News reader stops reading your Gmail and deletes your newsletters, including saved ones, and your sender list. Your Gmail doesn’t change. | reword (length: deletion dialog: says what is deleted and that Gmail doesn’t change) |
| Gmail is not connected. Connect it to bring approved newsletters into your feed. | Connect Gmail to add newsletters to your feed | shorten |

## apps/client/src/pages/Setup.tsx

| Before | After | Decision |
| --- | --- | --- |
| […] could not be changed. Try again. | Couldn’t change […]. Try again. | shorten |
| Continue, keep checking in the background | Continue while Gmail is checked | shorten |

## apps/client/src/pages/SharedLetter.tsx

| Before | After | Decision |
| --- | --- | --- |
| This newsletter is no longer shared. | This newsletter is no longer shared | reword |
| The link may have been turned off by the person who shared it. | The person who shared it may have turned off the link | shorten |
| This newsletter could not be loaded. | Couldn’t load this newsletter | shorten |
| Images are hidden so the sender cannot track this visit. | Images are hidden so the sender can’t track you | shorten |

## apps/client/src/pages/SignIn.tsx

| Before | After | Decision |
| --- | --- | --- |
| Create your account with […]: continue with that Google account, or get a sign-in email. | Use […] to create your account | shorten |
| Your outlets and newsletters are waiting, newest first. |  | delete |
| This account is suspended. Nothing in it was deleted. Ask the person who runs the app to restore it. | This account is suspended. Nothing was deleted. Ask the person who runs News reader to restore it. | shorten (length: says nothing was deleted and who can restore the account) |

## apps/client/src/pages/SignInArea.tsx

| Before | After | Decision |
| --- | --- | --- |
| The app is not set up. | News reader isn’t set up | shorten |

## apps/client/src/pages/SourceFilter.tsx

| Before | After | Decision |
| --- | --- | --- |
| […] · hidden from your feed | Not in your feed | shorten |
| Close the source list | Close sources | shorten |
| Turns off again next time you open the app | Turns off when you reopen News reader | shorten |

## apps/client/src/pages/Sources.tsx

| Before | After | Decision |
| --- | --- | --- |
| The change was not saved. Try again. | Couldn’t save. Try again. | shorten |
| […] is in your feed. | Following […] | shorten |
| Sources did not load. | Couldn’t load your sources | reword |
| The server did not answer. Try again soon. | Try again in a few minutes | shorten |
| You don’t follow any news outlets yet. Add some to see their stories in your feed. | You don’t follow any outlets yet | shorten |
| Approve newsletters, open a source, or stop one. |  | delete |
| Open an outlet to see only its stories. |  | delete |
|  | Stopped following […] | new |
| […] is out of your feed. |  | delete |

## apps/client/src/pages/StopFollowing.tsx

| Before | After | Decision |
| --- | --- | --- |
| Stopped following […]. | Stopped following […] | reword |
| That change was not saved. Try again. | Couldn’t save. Try again. | shorten |
| The newsletter you saved stays on your Saved page. | The newsletter you saved stays in Saved | shorten |
| The […] newsletters you saved stay on your Saved page. | The […] newsletters you saved stay in Saved | shorten |
| Its other newsletters will be removed from News reader, and new ones will not be stored. Your Gmail is not changed. You can follow it again from Review newsletters on Sources. | This deletes its other newsletters from News reader and stops new ones. Your Gmail doesn’t change. You can follow it again in Sources, under Review newsletters. | shorten (length: deletion dialog: says what is deleted, that Gmail doesn’t change and how to undo it) |
|  | Stop following | new |

## apps/client/src/pages/UnsaveKept.tsx

| Before | After | Decision |
| --- | --- | --- |
| You no longer follow […], so this newsletter will be deleted. | You no longer follow […], so unsaving this newsletter deletes it | reword |

## apps/client/src/pages/admin/AccountProfile.tsx

| Before | After | Decision |
| --- | --- | --- |
| Bluesky did not show its recent posts. | Not verified on Bluesky | shorten |
| Bluesky shows no verification for this account. |  | delete |
| · Bluesky marks it no longer valid | · no longer valid on Bluesky | shorten |
| · Bluesky lets this account verify others | · can verify others on Bluesky | shorten |
|  | Couldn’t load recent posts | new |
| No posts yet. | No posts yet | reword |

## apps/client/src/pages/admin/AccountResults.tsx

| Before | After | Decision |
| --- | --- | --- |
| No Bluesky accounts matched “[…]”. Try a shorter name, or the outlet’s web domain. | No accounts match “[…]”. Try a shorter name or the outlet’s domain. | shorten |

## apps/client/src/pages/admin/AddOutlet.tsx

| Before | After | Decision |
| --- | --- | --- |
| That did not work. Nothing changed. Try again. | That didn’t work. Nothing changed. Try again. | shorten |
| Bluesky could not be reached. Try again. | Couldn’t reach Bluesky. Try again. | shorten |
| @[…] is added to […]. | Added @[…] to […] | shorten |
| […] is added. The next pass reads it. | Added […]. Its stories arrive within about 10 minutes. | reword |
| Search for its Bluesky account by name. Nothing is stored until you add it. |  | delete |
| A publication’s name, a handle, @handle or bsky.app profile link. | Name, handle or bsky.app link | shorten |
| That account is already listed under […]. Nothing was added. | Already listed under […] | shorten |
| Bluesky did not show its recent posts. You can still add it. | Couldn’t load recent posts. You can still add it. | shorten |
| None of its last […] posts link a story, so it would bring in no stories. Add it anyway? | None of its last […] posts link to a story. Add it anyway? | shorten |
| […] of its last […] posts link a story. | […] of its last […] posts link to a story | reword |
| Filled in from the Bluesky account. Check it. | From the Bluesky account. Check it. | shorten |
| Used in links. Lower-case letters, numbers and dashes. | Used in links. Lowercase letters, numbers and dashes. | reword |
| No proof this is the outlet’s own account: the handle is not on […] and Bluesky shows no verification. Add it as unverified? | Can’t confirm this is the outlet’s own account. The handle isn’t on […] and Bluesky hasn’t verified it. Add it as unverified? | shorten (length: Admin warning: gives both failed checks before the owner decides) |

## apps/client/src/pages/admin/EditOutlet.tsx

| Before | After | Decision |
| --- | --- | --- |
| […] is saved. | […] saved | shorten |
| That outlet is no longer listed. | That outlet is no longer listed | reword |

## apps/client/src/pages/admin/ErrorDetail.tsx

| Before | After | Decision |
| --- | --- | --- |
| That error is no longer recorded. | That error is no longer recorded | reword |

## apps/client/src/pages/admin/Failed.tsx

| Before | After | Decision |
| --- | --- | --- |
| Couldn’t load […]. Check your connection. | Couldn’t load […] | shorten |
| Could not load |  | delete |

## apps/client/src/pages/admin/Invitations.tsx

| Before | After | Decision |
| --- | --- | --- |
| Invite-only is on. New accounts need an invitation. | Invite-only is on | shorten |
| Sign-up is open. Anyone can create an account. | Sign-up is open to anyone | shorten |
| No open invitations. Use Invite to add someone. | No open invitations | shorten |
| The email didn’t send. Try Resend. | Email not sent. Use Resend to try again. | reword |
| Only invited addresses can create an account. People who already have one are not affected. | Only invited addresses can create an account. Existing accounts aren’t affected. | shorten |
| Anyone who finds the app can create an account. Gmail stays limited to each person’s own address. | Anyone can create an account | shorten |
| Only the owner can turn this on or off. | Only the owner can change this | shorten |
| […] won’t be able to create an account. The email you sent stops working. | […] can’t create an account, and the link in the email stops working | shorten |
| Cancel the invitation for […]? | Cancel invitation for […]? | shorten |
| The invitation for […] is cancelled. | Invitation for […] cancelled | shorten |
| Anyone who finds the app can create an account, by email or with Google. Waiting invitations keep working. Gmail stays limited to each person’s own address. | Anyone can create an account, by email or with Google. Waiting invitations keep working. Gmail stays limited to each person’s own address. | shorten (length: dialog for opening sign-up to everyone: says exactly what changes) |

## apps/client/src/pages/admin/InviteSheet.tsx

| Before | After | Decision |
| --- | --- | --- |
| They get an email with a button to the sign-in page. They can create an account only with this address, by email or with Google, and connect only this Gmail. The invitation works for 30 days. | They can sign up only with this address and connect only this Gmail. The invitation lasts 30 days. | shorten (length: says how the invitation is limited before it is sent) |

## apps/client/src/pages/admin/OutletDetail.tsx

| Before | After | Decision |
| --- | --- | --- |
| That did not work. Nothing changed. Try again. | That didn’t work. Nothing changed. Try again. | shorten |
| @[…] is read again. |  | delete |
| Bluesky has no account with this id any more. | This Bluesky account no longer exists | shorten |
| Bluesky could not be reached. Try again. | Couldn’t reach Bluesky. Try again. | shorten |
|  | Handle changed to @[…] | new |
| The account now reads as @[…]. |  | delete |
| Handle moved: @[…] no longer points at this account (noticed […]). Reading stopped. Check the handle to see where it went. | @[…] no longer points to this account (noticed […]), so reading stopped. Check the handle to see where it went. | shorten (length: Admin warning: says why reading stopped and how to fix it) |
| The last […] failed. The next pass tries again. See runs | The last […] failed. Next try within 10 minutes. See runs | reword (period: ends with a link, See runs, not a sentence) |
| The handle still points at this account. | The handle is still correct | shorten |
| The account is now @[…] (proof: […]). | The account is now @[…] (proof: […]) | reword |
| That outlet is no longer listed. | That outlet is no longer listed | reword |
| […] is paused. | […] paused | shorten |
|  | […] resumed | new |
| […] is read again. |  | delete |
| […] is removed. | Removed @[…]. Its stories stay. | reword |
| @[…] is removed. Its stories stay. | […] is removed | shorten |
| No accounts: this outlet is not read. Add its Bluesky account. | No accounts, so no stories arrive. Add its Bluesky account. | shorten |
| Deletes the outlet, its accounts and the […] […] it brought in, for every reader. | Deletes the outlet, its accounts and its […] […] for every reader | shorten |
| The news feed stops reading this account. The stories it already brought in stay. | News reader stops reading this account. Its stories stay. | shorten |
| This deletes […], its […] and the […] […] it brought in, for every reader. It can’t be undone. | This deletes […], its […] and its […] […] for every reader. It can’t be undone. | shorten (length: deletion dialog: says what is deleted and that it can’t be undone) |

## apps/client/src/pages/admin/OutletsTab.tsx

| Before | After | Decision |
| --- | --- | --- |
| No outlets yet. Add the first one from its Bluesky handle. | No outlets yet | shorten |
| Outlets the news feed reads, and their Bluesky accounts. |  | delete |
| Needs a look · […] | Needs attention · […] | shorten |

## apps/client/src/pages/admin/RequestsList.tsx

| Before | After | Decision |
| --- | --- | --- |
| No outlet requests are waiting. | No requests waiting | shorten |

## apps/client/src/pages/admin/RequestsTab.tsx

| Before | After | Decision |
| --- | --- | --- |
| […]: […] marked […]. | […]: […] marked […] | reword |
| […] requests are | […] requests | shorten |
| Outlets readers asked for. Add the outlet under Outlets, then mark it Added. | Add the outlet under Outlets, then mark it Added | shorten |

## apps/client/src/pages/admin/RunDetail.tsx

| Before | After | Decision |
| --- | --- | --- |
| This pass recorded no account results. | No accounts in this pass | shorten |

## apps/client/src/pages/admin/RunsTab.tsx

| Before | After | Decision |
| --- | --- | --- |
| A pass started at […] and is still running. | Running since […] | shorten |
| No passes in the last 7 days. […] | Last pass […], took […][…] | shorten |
| […] […] failed. | . […] […] failed. | reword |
| Errors the workers recorded, grouped when they are the same error. Most recently seen first. | Newest first, with repeats grouped | shorten |
| No errors recorded. | No errors recorded | reword |
| Runs, nothing in 7 days | Nothing in 7 days | shorten |
| Last pass […] finished in […].[…] | Last pass: […] | shorten |
| The last one was […]. |  | delete |
| Ingest passes of the last 7 days, newest first. News is read every 10 minutes. | Last 7 days. News is read every 10 minutes. | shorten |

## apps/client/src/pages/admin/UsersTab.tsx

| Before | After | Decision |
| --- | --- | --- |
| […] will see Admin the next time the app opens: outlets, runs, every user’s email and these controls. | […] will see all of Admin: outlets, runs, every user’s email and these controls | shorten |
| […] is an admin. | […] is now an admin | reword |
| […] loses every admin screen and action straight away. | […] loses access to Admin right away | shorten |
| […] is no longer an admin. | […] is no longer an admin | reword |
| […] is signed out and can’t sign in or use the app until unsuspended. Nothing they have is deleted. | […] is signed out and can’t sign in until unsuspended. Nothing is deleted. | shorten |
| […] is suspended. | […] is suspended | reword |
| […] can sign in again, with everything as before. | […] can sign in again. Nothing was deleted. | reword |
| […] can sign in again. | […] can sign in again | shorten |
| This deletes […] and everything that is theirs: stored newsletters, senders, the Gmail connection, followed outlets, reading state, shared links and outlet requests. It can’t be undone. To keep their data, suspend them instead. | This deletes […] and all their data: newsletters, senders, the Gmail connection, followed outlets, reading history, shared links and outlet requests. It can’t be undone. To keep their data, suspend them instead. | shorten (length: deletion dialog: lists everything deleted and the way to keep it) |
| […] is deleted. | […] is deleted | reword |
| Everyone with an account, and the people you invited. Nothing a reader reads or receives is shown here. […] | Reading activity isn’t shown | shorten |
| Only the owner can make someone an admin or remove the role. | Reading activity isn’t shown. Only the owner can add or remove admins. | reword |

## apps/client/src/pages/admin/format.ts

| Before | After | Decision |
| --- | --- | --- |
| Did not finish | Didn’t finish | shorten |

## apps/client/src/pages/alerts/AlertsControls.tsx

| Before | After | Decision |
| --- | --- | --- |
| At most one alert an hour | At most one an hour | shorten |
| At the time you choose | At […] | shorten |
| At […] unless you change it |  | delete |
| Time for the daily alert | Daily alert time | shorten |
| How many newsletters are unread |  | delete |

## apps/client/src/pages/alerts/AlertsSheet.tsx

| Before | After | Decision |
| --- | --- | --- |
| Stay up to date | Get newsletter alerts | shorten |
| Get a short alert like “You have 3 unread newsletters”. It never says who sent what. You can change this any time in Settings. | Alerts say how many newsletters are unread, never who sent them. Change this any time in Settings. | shorten (length: says what an alert shows before asking for permission) |
| That was not saved. Try again. | Couldn’t save. Try again. | shorten |

## apps/client/src/pages/alerts/DeviceOffer.tsx

| Before | After | Decision |
| --- | --- | --- |
| Your alerts are on. Get them on this device too? | Get alerts on this device too? | shorten |

## apps/client/src/pages/alerts/notes.ts

| Before | After | Decision |
| --- | --- | --- |
| Blocked by this device | Blocked on this device | reword |
| On iPhone, alerts work in the app added to your Home Screen. In Safari, tap Share › Add to Home Screen, then open News reader from there. | Alerts on iPhone need the Home Screen app. In Safari, tap Share › Add to Home Screen, then open News reader from there. | shorten (length: step-by-step instructions for iPhone) |
| This device is blocking alerts from News reader. To allow them, open the notification settings of your phone, computer or browser and allow News reader. | Alerts are blocked. Allow News reader in this device’s or browser’s notification settings. | shorten |
| Alerts are not in the iPhone app yet. They work in the News reader web app added to your Home Screen. | Alerts aren’t in the iPhone app yet. They work in the web app added to your Home Screen. | shorten (length: says where alerts do work on an iPhone) |
| On for this device. Alerts also go to your other devices where you turned them on. | On for this device and others where you turned them on | shorten |
| The number on the app icon changes only while News reader is open. | The icon count updates only while News reader is open | shorten |
| This device did not allow alerts. Your choice is saved; you can allow them later in Settings. | This device blocked alerts. You can allow them later in Settings. | shorten |

## apps/client/src/pages/settings/SettingsDisplay.tsx

| Before | After | Decision |
| --- | --- | --- |
| Light or dark, as the device is set | Matches your device | shorten |
| Paper grey ground | Light gray background | reword |
| True black | Black background | reword |
| Black and white, turns pages instead of scrolling. For e-ink screens | Black and white with page turns, for e-ink screens | shorten |
| […] is on for this device, but it could not be saved to your account. It will try again next time. | […] is on for this device, but couldn’t be saved to your account | shorten |

## apps/client/src/pages/settings/SettingsNotifications.tsx

| Before | After | Decision |
| --- | --- | --- |
| That change was not saved. Try again. | Couldn’t save. Try again. | shorten |
| Alerts are on for your account but not on this device. Turn on for this device | Alerts are off on this device. Turn on | shorten (period: ends with a button, Turn on, not a sentence) |

## apps/client/src/pages/settings/SettingsTextSize.tsx

| Before | After | Decision |
| --- | --- | --- |
| Changes the app’s text on this device. Each newsletter has its own size, in its ⋯ menu. | Only on this device. Each newsletter has its own size in its ⋯ menu. | shorten |
| The quick brown fox jumps over the lazy dog. This is how text looks across the app. | This is how text looks in News reader | shorten |

## apps/client/src/pages/setup/StepGmail.tsx

| Before | After | Decision |
| --- | --- | --- |
| Gmail is connected: […]. Next, review the newsletters found there. | […] is connected. Next, review your newsletters. | shorten |
| The app looks through your last 30 days of Gmail for mail that looks like a newsletter. You decide which ones go in your feed. | News reader checks your last 30 days of Gmail for newsletters. You choose which ones to add. | shorten (length: says what is read from Gmail before the reader connects it) |
| Until you approve a sender, the app keeps only the subject and first line of its 5 latest emails. Other mail is never stored. | Until you approve a sender, News reader keeps only the subject and first line of its 5 latest emails. Other mail is never stored. | reword (length: says what is kept from Gmail before the reader connects it) |
| Gmail has to be […]. | Connect […] | shorten |

## apps/client/src/pages/setup/StepOutlets.tsx

| Before | After | Decision |
| --- | --- | --- |
| These are the outlets in your feed now. Change them here or any time in Sources. | You can change these any time in Sources | shorten |
| Pick the outlets whose stories you want in your feed. Change this any time in Sources. | You can change these any time in Sources | shorten |
| The outlets could not be loaded. You can choose them later in Sources. | Couldn’t load outlets. You can choose them later in Sources. | shorten |

## apps/client/src/pages/setup/StepReview.tsx

| Before | After | Decision |
| --- | --- | --- |
| Approve the ones you want in your feed. Rejecting one deletes what the app kept from it. | Approve the ones you want. Rejecting a sender deletes its email previews. | shorten |
| Senders show up here as they are found. | Looking for newsletters… | shorten |
| No senders are waiting. New ones show up under Review newsletters in Sources. | No newsletters to review. New ones appear in Sources. | shorten |
| Gmail isn’t connected, so there is nothing to review yet. Connect it any time in Settings; its newsletters then wait for you under Review newsletters in Sources. | Connect Gmail in Settings to review newsletters | shorten |

## apps/client/src/pages/setup/StepWelcome.tsx

| Before | After | Decision |
| --- | --- | --- |
| Three quick steps and your feed is ready. You can skip any of them. | Set up your feed in three steps. You can skip any of them. | shorten |
| One feed, newest first | News and newsletters in one feed | reword |
| News and your newsletters arrive together. Nothing is ranked or hidden from you. |  | delete |
| Two kinds, two colors | Colors show the type | reword |
| Blue marks news from outlets. Red marks newsletters from your Gmail. | Blue is news. Red is newsletters. | shorten |
| Sources is yours | Change it in Sources | reword |
| Choose outlets and review newsletters there, any time. | Choose outlets and review newsletters | shorten |

## apps/client/src/pages/setup/progressText.ts

| Before | After | Decision |
| --- | --- | --- |
| Couldn’t check Gmail right now | Couldn’t check Gmail | shorten |
| New senders will appear under Review newsletters as the background check finds them. | New newsletters to review will appear in Sources | shorten |
| […] · […] found. The rest of your last 30 days is checked in the background. | […] checked, […] found. Still checking the rest of your last 30 days. | shorten |

## apps/client/src/pages/sources/Discover.tsx

| Before | After | Decision |
| --- | --- | --- |
| Outlets did not load. | Couldn’t load outlets | shorten |
| The server did not answer. Try again soon. | Try again in a few minutes | shorten |
| You follow every outlet we have. | You follow every outlet | shorten |
| Missing a news site? Ask us to add it. | Missing a site? Request it | shorten (period: link text: a question and an action) |
| […] […] you don’t follow · A to Z | […] […] · A to Z | shorten |
| No outlet matches “[…]”. | No outlets match “[…]” | reword |
| Can’t find “[…]”? Ask us to add it. | Request “[…]” | shorten |
| This link cannot be opened. | Couldn’t open this link | shorten |

## apps/client/src/pages/sources/NewsletterReview.tsx

| Before | After | Decision |
| --- | --- | --- |
| Google stopped the Gmail connection. Your decisions still save, but new mail will not arrive until you connect again. | Reconnect Gmail to get new newsletters | shorten |
| Newsletters did not load. | Couldn’t load your newsletters | reword |
| You are offline. Try again when you are back online. | You’re offline. Connect to the internet and try again. | shorten |
| The server did not answer. Try again soon. | Try again in a few minutes | shorten |
| Newsletters you approve show up here. | No newsletters yet. Approve a sender to add one. | reword |
| Find it in your Gmail and add it | Search your Gmail | shorten |

## apps/client/src/pages/sources/OutletCard.tsx

| Before | After | Decision |
| --- | --- | --- |
| Recent stories did not load. | Couldn’t load recent stories | shorten |
| See recent stories from […] |  | delete |

## apps/client/src/pages/sources/OutletPreview.tsx

| Before | After | Decision |
| --- | --- | --- |
| This outlet did not load. | Couldn’t load this outlet | shorten |
| It may have been removed, or the server did not answer. Go back and try again. | It may have been removed. Go back and try again. | shorten |
| Recent stories. Follow to see them in your feed. | Follow to add these to your feed | shorten |
|  | Recent stories from […] | new |
| This link cannot be opened. | Couldn’t open this link | shorten |

## apps/client/src/pages/sources/RequestOutlet.tsx

| Before | After | Decision |
| --- | --- | --- |
| Thanks. We’ll look at adding […]. | Request sent. We’ll look at adding […]. | reword |
| Tell us which news site you’d like to read here. We review every request and add outlets ourselves. | Which news site should we add? We review each request. | shorten |
| A web address, such as houstonchronicle.com. | Such as houstonchronicle.com | shorten |

## apps/client/src/pages/sources/useFollow.ts

| Before | After | Decision |
| --- | --- | --- |
| The change was not saved. Try again. | Couldn’t save. Try again. | shorten |
| […] is in your feed. | Following […] | shorten |
| […] is out of your feed. | Stopped following […] | shorten |

## apps/client/src/pages/useFiling.tsx

| Before | After | Decision |
| --- | --- | --- |
| Removed from Saved. | Removed from Saved | reword |
| Removed from Saved and […] […]. | Removed from Saved and […] […] | reword |

## apps/client/src/pages/useSignIn.ts

| Before | After | Decision |
| --- | --- | --- |
| The link was not sent. | Couldn’t send the email | shorten |

## apps/client/src/senders/SenderPreviews.tsx

| Before | After | Decision |
| --- | --- | --- |
| Review some examples of recent emails from this sender |  | delete |
| No recent emails to show yet. | No recent emails yet | shorten |
| Recent emails did not load. | Couldn’t load recent emails | shorten |

## apps/client/src/senders/useSenders.ts

| Before | After | Decision |
| --- | --- | --- |
| Its newsletters from the last 30 days arrive after the next Gmail check, within about 10 minutes. | Newsletters from the last 30 days will arrive within about 10 minutes | shorten |
| Fetching its newsletters from the last 30 days… | Getting newsletters from the last 30 days… | shorten |
| […]: no newsletters in the last 30 days. | […]: no newsletters in the last 30 days | reword |
| […]: […] added. | Added […] from […] | reword |
| That change was not saved. Try again. | Couldn’t save. Try again. | shorten |
| […] added. Its last 30 days are on the way. | Added […]. Newsletters from the last 30 days are on the way. | reword |
| […] rejected. […] deleted. | Rejected […]. Its newsletters were deleted, except any you saved. | reword |
| […] rejected. Its stored newsletters were deleted. | Rejected […] | new |
| […] rejected. | Rejected […] and deleted […] | reword |
|  | […] rejected | new |

## apps/client/src/shell/AppContext.tsx

| Before | After | Decision |
| --- | --- | --- |
| This is the sample app; nothing was sent. | This is the sample app, so nothing was sent | reword |
| Gmail connected: […]. | Gmail connected: […] | reword |

## apps/client/src/shell/ConfigError.tsx

| Before | After | Decision |
| --- | --- | --- |
| The app is not set up. | News reader isn’t set up | shorten |

## packages/invite-edge/src/email.ts

| Before | After | Decision |
| --- | --- | --- |
| News reader puts the news outlets and the newsletters you follow in one quiet feed, newest first. Someone who runs it invited you to join. | News reader puts the news outlets and newsletters you follow in one feed. The person who runs it invited you to join. | shorten (length: an email to someone who has never seen News reader has to say what it is) |
| The button opens the sign-in page. Sign in with | Sign in with | shorten |
| , by email or with the Google account for that address. This invitation works until […]. | , by email or with Google. This invitation works until […]. | shorten |
| If you weren’t expecting this, you can ignore it; no account is made unless you sign in. | If you weren’t expecting this, you can ignore it. No account is made unless you sign in. | reword (length: tells a stranger that the invitation email is safe to ignore) |
| The link opens the sign-in page. Sign in with […], by email or with the Google account for that address. This invitation works until […]. | Sign in with […], by email or with Google. This invitation works until […]. | shorten |

## packages/ui/src/components/SignInPanel/SignInPanel.tsx

| Before | After | Decision |
| --- | --- | --- |
| Continue in your browser. Choose your Google account there, then come back to the app. | Choose your Google account in the browser, then come back here | shorten |
| Google may say the app is unverified: Google has not reviewed it yet. Choose Advanced, then continue to News reader. | Google may say the app is unverified because it hasn’t reviewed it yet. Choose Advanced, then continue to News reader. | reword (name: Google’s own warning calls it the app) (length: names the steps past Google’s warning screen) |
| We sent a sign-in link and a 6-digit code to […]. Open the link on this device, or type the code here. | We emailed a link and a 6-digit code to […]. Open the link on this device or enter the code. | shorten (length: names the address and both ways to finish signing in) |
| We sent a sign-in link to […]. Open it on this device to finish signing in. | We emailed a sign-in link to […]. Open it on this device. | shorten |
| A new email was sent. Use the newest link or code. | New email sent. Use its link or code. | shorten |
| A new link was sent. Use the newest one. | New email sent. Use its link. | shorten |
| Enter the 6-digit code from the email. | Enter the 6-digit code from the email | reword |
| Enter a full email address, like name@example.com. | Enter a full email address, like name@example.com | reword |

## supabase/templates/confirmation.html

| Before | After | Decision |
| --- | --- | --- |
| Follow the link below to confirm this email address and finish signing up. | Use this link to confirm your email address and finish signing up. | shorten |
| Or type this code in the app: | Or enter this code in the app: | reword (name: sets the app apart from the browser that opens the link) |
| Use the code if the link opens somewhere you are not signing in, such as Safari when you use News reader from your iPhone's Home Screen. | Use the code if the link opens in the wrong place, such as Safari when News reader is on your iPhone’s Home Screen. | shorten (length: explains when the code is needed, with the one common case) |

## supabase/templates/magic_link.html

| Before | After | Decision |
| --- | --- | --- |
| Follow the link below to sign in. This link expires shortly and can only be used once. | Use this link to sign in. It expires soon and works once. | shorten |
| Or type this code in the app: | Or enter this code in the app: | reword (name: sets the app apart from the browser that opens the link) |
| Use the code if the link opens somewhere you are not signing in, such as Safari when you use News reader from your iPhone's Home Screen. | Use the code if the link opens in the wrong place, such as Safari when News reader is on your iPhone’s Home Screen. | shorten (length: explains when the code is needed, with the one common case) |
