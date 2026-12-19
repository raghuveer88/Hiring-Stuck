# First-time-user test of the sending record (revision 2)

The approved plan for revision 2 ended with this check: could someone who has never seen the tool get through an interrupted Monday, and then answer the owner's question, "Which lists went out on Monday, and when?"

## How it was run

- **A fresh agent** that had seen none of the project played Pat Rivera, the office manager of Sunrise Home Services (example names and addresses).
- **What it was given:** only the page, the Monday section of the README, and two exports:
  - this morning's export
  - a colleague's export of the same morning, with one status changed
- **What it could do:** it drove a real Chrome through `qa/qa-browse.js`, with `index.html` opened straight from disk. It was not allowed to read the code or any project document.
- **What counted as sending:** the browser blocks the clipboard, so a press of "Copy and open email" counted as "I sent it".
- **The times:** they come from the computer's clock (Fri 18 Dec, 22:54), which in the story stands for Monday.
- **It rated every hesitation:** *blocks*, *slows* or *cosmetic*.

The sessions:

1. Set up, check the file, send 2 of 3 lists, close the tab.
2. After lunch: reopen, drop the same file, finish the last list.
3. The colleague says "use my file": drop her export.
4. Drop the tool's own spreadsheet by mistake.
5. Answer the owner from the report and the spreadsheet, first from the colleague's file, then from the morning's.

As a side try, it also dropped the morning's file again without changing the date.

## What it found, and what I did

The screenshots from before the fixes are in [`browser/sending-record/before-fixes/`](browser/sending-record/before-fixes/). The screenshots after them are in [`browser/sending-record/`](browser/sending-record/): see its table in [`browser/README.md`](browser/README.md).

| | Where | Rating | What she found | What I did |
| --- | --- | --- | --- | --- |
| S10 | Report and spreadsheet from the colleague's file | **Blocks** | Both said "0 of 3 lists marked as sent" and "Not sent yet" on every row, though all three had gone out from the morning's file. Send knew it, but the record didn't. "I would have told the owner nothing went out." | **Fixed.** A list sent from another file for the same date now shows in the report's Sent column and the spreadsheet's "List sent" column and Lists sheet, with when and from which file: 'Fri 18 Dec 2026, 23:13, from "discovered-sample.csv"'. The summary line reads "0 of 3 lists marked as sent for this file. 3 more were marked as sent from another file for this same date: see when and from which file." Scenario e, and `browser/sending-record/downloads/new-export/`. Sends of this same file for another date are named in a line of their own and not shown as sent, because the date changes the lists (owner's choice, 2026-12-18). Scenario f, and `browser/sending-record/downloads/another-date/`. |
| S13 | Same file, date left at the next day | Slows, could cause a second email | Send said "0 of 3 lists sent" and nothing about what had been sent from this same file. "This could happen if I finish the job the next morning." | **Fixed.** Check and Send now say "2 of 3 lists were already marked as sent from this same file, with days counted up to Mon 30 Nov 2026", and to press Change date and pick that date to carry on. Send's note links back to the date. Screenshots 11 and 12. |
| S7 | Send, after reopening | Slows, could cause a second email | Send opened on Dana's list, already sent, with the big blue button ready to press. | **Fixed.** Send now opens on the first list not sent yet, from this file or an earlier one. Screenshots 04 and 12. |
| S6 | Check's bottom bar | Slows | The blue note said "You've already marked 2 of 3 lists as sent", while the bar under it said "Nothing is sent yet." | **Fixed.** When lists are marked as sent, the bar says "Next you'll see each manager's email, and which ones are already marked as sent." Screenshot 11. |
| S8 | Check, colleague's file | Slows | Check said nothing about lists already sent today. The warning only came on Send. | **Fixed.** Check now says "All 3 lists were already marked as sent for this date, from another file. The Send screen shows which, and when, so nobody gets theirs twice." See `e-new-export-record.log`. |
| S9 | Send, colleague's file | Slows | The yellow note stopped her, but she didn't know whether to tick the empty boxes, or whether the new file changed anyone's list. | **Partly fixed.** The note now ends "Tick a list here only if you send it again." Each card says "Already sent at 23:13, from another file.", and the help under the second tick names the file. Not done: saying which lines differ between the two files. The tool keeps only the ticks, not the earlier file, so it has nothing to compare against. Screenshots 05 and 13. |
| S3 | Send | Cosmetic | Two "Mark as sent" boxes: which one counts? | **Fixed.** The help under the second box now says "It's the same tick as on the card." |
| S5 | Upload, on reopening | Slows | Nothing on the first screen said a job was half done, and the date had gone back to today. | **Partly fixed.** Dropping the file again now always says what was sent from it, even with the date at today (see S13). Not done: a line on the Upload screen itself. That changes the screen's layout, which needs the owner's approval. |
| S4 | Send | Slows a little | After ticking Dana, the page stayed on Dana. | **Not changed.** Moving to the next list by itself changes how Send works, which needs the owner's approval. With S7 fixed, Send opens on the next list to send whenever she comes back to it. |
| S11 | Downloads | Slows | Reports from both exports have the same file name. | **Not changed.** Each report and spreadsheet already names its export at the top ("File: …"), and now says which lists were sent, from where. Renaming the downloads would change the README and the evidence, so I left it as a follow-up. |
| S1 | Upload | Slows | "Dates in my file are written: Month first / Day first" with no hint how to tell. | **Not changed.** That is the QA round's date-order choice (QA-2), and the tool already warns when the dates don't fit the choice. A line saying so is a follow-up. |
| S2 | Check and Send | Cosmetic | The backup tip came up twice, once half under the bottom bar. | **Not changed.** It is about settings, not sending. A follow-up. |
| S12 | Wrong-file screen | Cosmetic | The new text was clear, but the shared heading "Fix the file and try again" made her think she should edit the spreadsheet. | **Not changed.** The heading is shared by every screen for a file that can't be used. The text under it says to drop the Discovered export instead. A follow-up. |
| S14 | Email preview | Cosmetic | Her own email says "Hi Pat Rivera," while the managers' say "Hi Dana,". | **Not changed.** Email wording, outside this round. A follow-up. |
| S15 | Report, Duplicates | Cosmetic | Dates written two ways side by side. | **Not changed.** A follow-up. |
| S16 | Check, Candidates table | Cosmetic | "47 rows read", but the rows run from 2 to 48. | **Not changed.** The row number is the line in her file, as Excel shows it. A follow-up. |

## What worked, in her words

- "Sent at 22:54 to dana@…" and "Kept in this browser, so it's still here if you close the page" were reassuring, "and in Session 2 they really were still there."
- In Session 3, the Send screen's warning named the earlier file, each list and its time. "It stopped me from sending again."
- "All 3 lists sent. Download the spreadsheet or the report now to keep a record of what went out." was "a good nudge".
- The tool recognised its own spreadsheet and told her what to drop instead.
- The report from the morning's file "answers the owner at a glance: one Lists table with a Sent column."
- From earlier rounds, still working:
  - the set-up
  - Change date
  - "All 47 rows accounted for"
  - "Who gets which list"
  - the email preview
  - the clipboard fallback

## The owner's question

**Before the fixes:**
- **From the morning's file:** her answer was quick and right. All three lists went out, Dana and Mike at 22:54 and her own list at 22:55.
- **From the colleague's file:** the record said nothing had gone out. "Quick and confident only if you happen to pick the right export."

**After the fixes:** the record from either file gives the same answer, with the times and the file they were sent from. Scenario e re-checked this in Chrome. Its downloaded report and spreadsheet are in `browser/sending-record/downloads/new-export/`.

The fixes were checked with the scenarios in `browser/sending-record/scenarios/` and with 711 unit tests, not by a second fresh agent. Later, every message about lists already sent was printed for every combination and read: see `qa/sending-matrix.js` and [`sending-record-messages.txt`](sending-record-messages.txt).
