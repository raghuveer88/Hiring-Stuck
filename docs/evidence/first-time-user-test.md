# First-time-user test

The approved plan for revision round 1 made this the main check: could someone who has never seen the tool do the Monday job alone? It was run in three passes:

1. **Me, first.** I walked through the merged page from disk in Chrome and Edge, as someone new to it.
2. **A fresh agent, round 1.** It had seen none of the project and got only the office manager's brief below.
3. **Fixes, then a second fresh agent, round 2.** Same brief, after the fixes.

## How the agents were set up

- Each agent played the office manager: not technical, told only "Open index.html, drop in this week's export, check it, and send the emails yourself."
- It drove a real headless Chrome through `tools/browse.js`, with the page opened straight from disk.
- It was not allowed to read the code, the settings file or any project document, only what the page shows. It could open the export files, as she could in Excel.
- Its tasks:
  1. The first visit.
  2. The Monday job on the sample, which was exported on 30 Nov but run on 16 Dec.
  3. Next week's file, with a new status.
  4. A broken export.
  5. Closing and reopening the browser.
  6. Changing two rules: offers chased after 5 days, and a new "Phone screen" stage.
  7. The Monday job on a phone-sized window.
- It recorded every hesitation, with the words on screen, and rated each one: *blocks*, *slows* or *cosmetic*.

## Pass 1: my own walk-through, before the agents

| Found | Fixed |
| --- | --- |
| With the 30 Nov file counted to 16 Dec, 35 candidates showed as stuck instead of 22. The note explaining why was the last card on the page, and the Check screen had no way to change the date. | The warning is at the top of Check, with a Change date button. The date can be changed right there. |
| If she skipped the first-visit card, her own address stayed office@example.com, and the No manager list would be addressed to it. | An example address counts as not set: Check and Send say "Your email isn't set yet". The card shows while her email is missing or an example. "Skip for now" hides it for that visit only. |
| Two notes pointed to a "Fix first" section that no longer exists. Stage tiles said "What managers are told" above the reason, which the email doesn't show. | Reworded: see [wording-review.md](wording-review.md). |
| The test tool reused an old Edge still running in the background, so a "fresh" run saw settings from an earlier run. | `tools/browse.js` closes the browser properly and won't start while the port is busy. The restart test was run again in Chrome and Edge, and saving survived. |

## Round 1: the fresh agent's report

The full report is in [first-time-user-round-1.md](first-time-user-round-1.md). Its verdict: a first-time office manager could do the Monday job alone in about 15 minutes, then 5–10 minutes a week. Two traps remained. Emails typed on Check were dropped unless she pressed "Save emails". And the old-file warning was easy to miss.

What was done about each finding:

| # | Finding | Rating | What was done |
| --- | --- | --- | --- |
| 1 | Emails typed on Check were dropped when she pressed Next. | slows, close to blocks | **Fixed.** Next saves them first. One that looks wrong keeps her on Check with its sentence. The hint under a typed box says "Not saved yet. Save emails or Next will save it." |
| 2 | The day counts depend on her reading the old-file warning. The date box starts at today. Send has no reminder. | slows | **Fixed.** For an old file the date box starts at its latest change, and she confirms with "Use this date". Send repeats the warning, with a way back to Check. A one-click button was not added, because she may have exported the file after its latest change. |
| 3 | A new status like "Background Check" has no stage that fits. | slows | **Partly.** The card says what to do when none fits, and links to Settings. Adding a stage from the picker itself would be a larger change, and is listed for later. |
| 4 | "Save stages" with nothing picked said "Saved". | slows | **Fixed:** "Pick a stage first, then save." |
| 5 | "Print report" downloads a page and doesn't print. A second download right after another didn't arrive. | slows | **Fixed:** "Download report to print". The download lines now say the file is downloading, not that it arrived. Chrome holds back a second automatic download that comes straight after another, and asks in a normal window. |
| 6 | "Mark as sent" is forgotten after a restart. | slows | **Kept** at the time, as a known limit. **Changed in revision 2:** the ticks are kept per file and date (see [revision-2-feedback.md](../revision-2-feedback.md)). |
| 7 | Phone: "Change date" broke mid-word, and the bottom bar was tall. | slows | **Fixed.** The link no longer breaks, and on a phone the bar keeps only its buttons. **Kept:** the table scrolls inside its own box (eight columns can't fit 360 px, and the page itself never scrolls sideways); long addresses scroll inside their box; "Ctrl+V" (the computer is the main use). |
| 8a | Her own email ends "Reply to Maria Lopez". | cosmetic | **Fixed.** Her own list has no closing line. "Hi Maria Lopez," stays: the standard name "Office Manager" has no first name to use. |
| 8b | The Electrician note left one candidate unexplained, or read "10 … 10 of them". | cosmetic | **Fixed:** "…; the other 1 is closed or not stuck yet", or "All 10 are on your own list". |
| 8c | Settings said "the file" for the settings file. The top line said "Nothing changed yet" while the bar said "Changes not saved yet". | cosmetic | **Fixed:** "Go back to the standard settings", and "You haven't saved any changes yet." |
| 8d | "status not updated" appeared in a note and nowhere else. | cosmetic | **Fixed:** the note says what happens instead. |
| 8e | The header shows "Sample Home Services" before setup. | cosmetic | **Kept.** It is the company name in the settings file until she sets hers. The setup card asks for it. |
| 8f | The email says "Longest wait first" but is grouped by next action. | cosmetic | **Kept.** It is true within each group. The email stays as in the approved mockup (the user's decision). |
| 8g | The side menu in Settings doesn't follow scrolling. "Download a backup" shows no confirmation. The broken-file screen lists other cases she doesn't need. | cosmetic | **Kept** for now. |
| 8h | Settings offers "the one further along" while Check says "The newer record was kept". | cosmetic | **Kept.** Both are true: the setting chooses the rule, the standard rule is the newer record, and the note names the rule that decided. Later the user made "further along" the standard rule (PLAN.md 8.6). |
| – | One test profile lost saved data after the old test tool killed the browser ("checksum mismatch"). | – | The old tool killed the browser without letting it close. The fixed tool closes it properly. Restart tests with the fixed tool kept everything, in Chrome and Edge. A manual close-and-reopen on her own browser is on the user's checklist. |
| – | The agent's downloads went into the real Downloads folder. | – | Moved out. `tools/browse.js` now saves downloads in its own output folder. |

## Round 2: a new agent, after the fixes

The full report is in [first-time-user-round-2.md](first-time-user-round-2.md). It ran against commit 51d71af, with the same brief as round 1. Its verdict: a first-time office manager could do the Monday job alone in about 10–15 minutes the first time, then about 5 minutes a week. Nothing blocked her, and the two round-1 traps were gone: Next saved her typed emails, and the old-file warning sat at the top. The risks it found were quieter.

What was done about each finding:

| # | Finding | Rating | What was done |
| --- | --- | --- | --- |
| F1 | The date box starts at the latest status change, which isn't always the export day. The old-file warning stayed after she picked a date on purpose. | slows | **Fixed.** A line under the date box says it starts at the latest status change in the file, and to pick the export day if that was another day. Once she picks a date herself, the warning no longer shows on Check or Send. The box still starts at the latest change: the file doesn't say when it was exported. |
| F2 | The stage picker's names aren't Discovered's. "Open Settings" opened at the top. A note said "on the Check screen" while she was on it. | slows | **Fixed.** Each option shows the status names it covers and its day limit, for example "Offer out (Offer Sent, Offer Made) · 7 days". The link reads "Open Hiring stages in Settings" and lands there, with the side menu marked. The note is reworded. |
| F3 | A new stage went above Hired and took 7 clicks to move. The stage before it kept a next action that was now wrong. A stage with no next action could be saved. | slows | **Fixed.** "Put it after" chooses where the new stage goes. The hint reminds her to check the next action of the stage before it. A stage that is still open can't be saved without a next action, because it heads the list in the managers' emails. A stage with no status names can still be saved, because no candidate is in it until she adds one. |
| F4 | "Mark as sent" ticks are lost when the page is closed, and the report doesn't show them. | slows | **Not changed at the time: a known limit.** Keeping a sending record was new behaviour that the plan didn't include. **Changed in revision 2**, after the reviewer's feedback: the ticks survive a reload or restart for the same file and date, and the report and spreadsheet show which lists were sent and when. See [revision-2-feedback.md](../revision-2-feedback.md). |
| F5 | In the spreadsheet, duplicate rows had blank email, manager and score cells. A needs-a-check row showed the stage's action, not "Check this row in Discovered". | slows | **Fixed.** Duplicate lines keep every value from the file. A needs-a-check line says the same as the Check screen. |
| F6 | At phone width: the table scrolls sideways, email boxes cut the address, "Mark as sent" is far from the send buttons, and the help mentions Ctrl+V. | slows | **Not changed: a known limit.** The page works at 360 px and nothing is cut off the page. A card layout for the table is a layout change, which needs the user's approval first. |
| F7 | If she skips setup, her emails are signed "Office Manager". | slows, only if she skips setup | **Partly.** Check already says her email isn't set and points to Settings. The setup card comes back on her next visit until her email is set. The name has no separate warning. |
| F8 | "Longest wait first" isn't true across the whole email: it is grouped by action. | cosmetic | **Kept.** The email stays as in the approved mockup (the user's decision). Within each group the longest wait is first. |
| F9 | It isn't clear that "Stuck after 5 days" means stuck from day 6. | cosmetic | **Fixed.** The Hiring stages intro says: "Stuck after 5 days" means stuck from day 6 with no change. DEFINITION.md says "more than" the limit, so the counting stays as it is. |
| F10 | "How saving works" only showed after a save. "Download a backup" was silent. | cosmetic | **Fixed.** "How saving works" is always at the top of Settings. After "Download a backup" a line says it is downloading, where to keep it, and how to load it. |
| F11 | Small points: the tile "on managers' lists" includes her own list; "stuck within 7 days" reads as the past; the header shows "Sample Home Services" before setup; "has a score" versus "score 72"; the sticky bar covers "Save emails". | cosmetic | **Partly.** The tiles now say "on this week's lists" and "stuck in the next 7 days". Kept: the standard company name until setup replaces it; the email's score wording, which is the mockup's; the sticky bar, because Next now saves typed emails anyway. |

### Checked after the fixes

The round-2 fixes were walked in Chrome and Edge, both opened from disk, with no page errors:
- The sample at 16 Dec showed the warning. "Change date" started at 30 Nov, with the explaining line. After "Use this date" the warning was gone, the totals were 22 / 11 / 5 / 2 / 4 / 3, and Send showed no warning.
- On the unknown-status file, the picker listed each stage's status names and days. "Open Hiring stages in Settings" landed on Hiring stages, with the side menu marked and the heading focused.
- "Download a backup" showed its line. The file went into the test tool's own folder.
- A new "Phone screen" stage, added with "Put it after", could not be saved without a next action.
- The spreadsheet from the real engine kept the email, manager and score on rows 6, 25 and 47, and row 3 said "Check this row in Discovered".

A third agent run was not done. The round-2 findings were smaller and each fix is covered by a test and the walk above.
