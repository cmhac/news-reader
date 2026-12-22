---
name: ui-copy
description: Use whenever you write, change or propose text that a person sees or hears in News reader (labels, buttons, descriptions, empty screens, errors, dialogs, alerts, emails, Admin, screen reader names), before writing it and again before you commit or push.
---

# UI copy

Text in this app used to over-explain. It repeated the title above it, reassured readers about things they hadn't asked, and described how the system works. Most of it needed deleting, not polishing. This skill is the only copy of the writing rules. Everything else in the repo points here.

## When to use

- Before you write any interface text, however small, and when wording is proposed in a spec or mockup.
- After any later edit to that text.
- For text outside the screens too: emails, alerts, messages raised in database migrations, the search preview and spoken names for screen readers.
- Not for logs, code comments, documentation, or text inside newsletters and news stories.

## Steps

1. **Find out what is true.** Read the code behind the text: what is stored, deleted, counted or sent, and what can be undone. Never write a claim you haven't checked.
2. **Try deleting it.** Cover the line and look at the screen. If the title, the button or the control already says it, leave it out. A description needs a reason to exist.
3. **Keep one idea, and put it first.** Say what happened or what to do. Drop background, reassurance and causes the app doesn't know.
4. **Say what the reader sees.** Don't mention the server, background checks, passes, syncing steps or stored credentials. Admin and the Privacy page may name them where the reader needs them.
5. **Use everyday words, then read it aloud.** If you wouldn't say it to someone next to you, rewrite it.
6. **Check it against the rules below** and against its neighbors: the same thing has the same name on every screen, and a count of one reads "1 newsletter".
7. **Read it in place,** on a phone, with real values filled in. When you removed a visible description, make sure the control still has a clear spoken name.
8. **Write the copy review.** Run `pnpm gate ui-copy --write`. It lists every changed line in `specs/NNN-slug/ui-copy/review.json`. Give each one a decision (`new`, `shorten`, `reword`, `delete`, `keep`, or `not shown` when people never see it) and write in `notes` what you checked. Run it again, then commit both files. Text you change afterward needs another pass.

### House style

- Sentence case.
- Contractions, except in the Privacy page and serious warnings (`contraction`).
- No em dashes (`dash`). No semicolons outside the Privacy page (`semicolon`).
- No "please", "sorry", "oops", "invalid" or "successfully" (`word`).
- "News reader", never "the app" (`name`). "We" only where a person acts, such as reviewing outlet requests.
- No final period on titles, labels and single sentences. Two or more sentences have them. Emails and the Privacy page use normal punctuation (`period`).
- Curly apostrophes and quotation marks.

### Length

| Type | Limit |
| --- | --- |
| Screen or setting description | 12 words, and none by default |
| Field hint | 10 words |
| Empty screen | Title plus 12 words |
| Error | 15 words |
| Success message | 5 words, plus any consequence the reader must know |
| Button | 3 words |

The check blocks anything over 15 words (`length`). The tighter limits are yours to keep.

### Standard messages

The same event reads the same way everywhere (`standard`).

| Event | Text |
| --- | --- |
| A change can't be saved | Couldn’t save. Try again. |
| Something can't load | Couldn’t load [thing] |
| A link can't open | Couldn’t open this link |
| A link can't be shared | Couldn’t share the link. Try again. |
| No connection | You’re offline. Connect to the internet and try again. |
| Gmail access has ended | Reconnect Gmail to get new newsletters |

An error says what happened and what to do. Leave out "Try again" when a Try again button is beside it.

### Facts you may not drop

Where the reader makes the decision, keep: what is deleted, what stays and whether it can be undone; what Gmail access is used for; who can see something; and any limit or time. These may go over the length limit, with an exception.

### Exceptions

When a rule is wrong for one line, add the rule and the reason to its entry: `"exceptions": { "length": "says what is deleted and what stays" }`. A reason describes that line. "Approved" or "needed" is not one.

### Examples from this app

| Before | After | Why |
| --- | --- | --- |
| That is everything. | No more items | A label, and it names the thing |
| Counting stored newsletters… | Counting newsletters… | "Stored" is about the system |
| Sources is yours | Change it in Sources | Says what to do |
| Newest first, with no ranking and no algorithm | (deleted) | It wasn't true, and nobody asked |
| The setting could not be saved. | Couldn’t save. Try again. | Standard message |

## Output

- Text that follows these rules, on the screen and in the tests that check it.
- A committed `ui-copy/review.json` and `review.md` in the feature's spec folder that `pnpm gate ui-copy --review` accepts. Chris reads `review.md` on the pull request.

## Never

- Never fill in decisions without reading each line, and never give many lines the same reason.
- Never loosen `tooling/ui-copy.yaml`, a rule in `tooling/src/ui-copy/rules.ts` or this skill to get a line through. Only Chris can approve that.
- Never build a sentence in a way the check can't read, such as an array of words.
- Never remove or loosen a test that checks wording. Change it to the new wording.
- Never use `--no-verify`. If the check looks wrong, stop and ask Chris.
