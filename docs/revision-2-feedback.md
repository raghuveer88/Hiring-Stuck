# Revision 2: the sending record

## The feedback, word for word

> first-time-user test (F4) found that 'Mark as sent' ticks disappear on reload or close, and the report doesn't record what went out; you kept it as a known limit. Mondays get interrupted: if she closes the tab after sending two of three lists, she can't tell who already has theirs, so a manager may get it twice or not at all, and the owner has no record to check. Good looks like: sending progress survives a reload for the same file and date, and the report or spreadsheet shows which lists were sent and when.

## Why my "known limit" call was wrong

I filed F4 as a known limit because keeping a sending record was "new behaviour the plan didn't include". That was the wrong test to use. The plan was mine, and the gap goes straight to the job she does every Monday: send each manager their list, once.

- **The ticks lived only in the page's memory.** A reload, a closed tab, a crash or "Start over" wiped them.
- **The leave warning from QA-10 didn't cover it.** It was the browser's generic "Leave site?". It doesn't appear when a laptop lid closes, and it says nothing about who was already sent.
- **The report looked like a record of sending, but wasn't.** Its "Sent to" column held only the address, which is what misled the tester.

## What changed

| She does | Before | Now |
| --- | --- | --- |
| Ticks "Mark as sent" | A tick on the card, far from the send buttons | The tick on the card, and a second one right under the send buttons. Both say "Sent at 10:42" (and the address, under the buttons) |
| Closes the page after 2 of 3, comes back, drops the same file | All ticks gone | Check says "You've already marked 2 of 3 lists as sent for this file and date". Send has both ticks back with their times, and opens on the list still to send |
| Drops a new export of the same morning | All ticks gone | Nothing ticked, but a note names who was marked as sent that day, from which file and when. Each of those cards says "Already sent at 10:42, from another file." Check says so too |
| Finishes the next morning with the same file, the date left at today | All ticks gone | Check and Send say what was sent from this file, with days counted up to which date, and to change the date back to carry on |
| Ticks the last list | "All 3 lists sent" | The same, plus "Download the spreadsheet or the report now to keep a record" |
| Downloads the report | "Sent to" column with the address | "Email address" column, a "Sent" column with the date and time, and "2 of 3 lists marked as sent." Made from a second export, it still shows the lists sent from the first, and from which file. Made with another date, it shows only what was ticked for that date, and names the other date's sends in a line above the table |
| Downloads the spreadsheet | Nothing about sending | A "List sent" column on every candidate's line, and a "Lists" sheet with one line per manager and when it went |
| Uses a browser that blocks saving | No sign the ticks would be lost | Send says the ticks won't be kept and to download the record; closing the page asks first |
| Drops the tool's own spreadsheet by mistake | "The file has no Status column. Export again from Discovered" | "This is the tool's own spreadsheet, not a Discovered export", and what to do |

## Decisions

The owner chose three of these when we discussed the feedback:
- **The second tick beside the send buttons:** a layout change, so it needed the owner's approval.
- **The warning for a new file on the same date.**
- **Both the column and the Lists sheet in the spreadsheet.**

The rest are mine, and `PLAN.md` section 10.2 has them in full.

- **A run is one file plus one date.** The file is known by its contents, not its name. So the same export brings back its ticks whatever it's called, and last week's "export.csv" never brings back last week's.
- **A new file for the same date ticks nothing; it only warns.** Its lists can differ, and she decides.
- **The tick stays manual.** The tool can't see her email app, so pressing Copy or Download doesn't tick it for her.
- **The leave warning now shows only when the ticks can't be kept.** When they are kept, leaving loses nothing, and the browser's "changes may not be saved" would be untrue. This replaces the QA-10 rule.
- **The command line has no sending record.** It keeps its 17-column spreadsheet, with a Lists sheet added.
- **The same file counted up to another date ticks nothing, but it warns.** Her date goes back to today when the page is reopened, so finishing on Tuesday is the likely way in. The warning names the date to go back to. *(Added after the first-time-user test, S13.)*
- **A list sent from an earlier file or date is not treated as unsent on Send.** Its card says "Already sent", and Send opens on a list nobody has had yet. *(Added after the first-time-user test, S7.)*
- **The report and the spreadsheet are for one file and one date.** A list sent from a second export of the same date shows as sent, with that file and the time (S10). A list sent from this same file counted up to another date doesn't. *(The owner's choice, 2026-12-18.)*
  - **Why:** changing the date changes the lists. From 30 Nov to 1 Dec, three candidates change group, and one who was in no email joins a list.
  - **What happened before:** I had first shown those sends as sent too. The owner spotted it: the 1 Dec spreadsheet said "List sent" on a candidate who was in no email that went out.
  - **Now:** they are named in one line above the Lists table and in the spreadsheet's top line, saying those lists were different.

## Found while discussing it: the tool's own spreadsheet dropped back in

The owner asked what happens if the downloaded spreadsheet goes back into Upload. I built it from the sample and fed it back:
- **As downloaded,** the tool read its "Counted up to Mon 30 Nov 2026" line as the column names. It said "The file has no Status column. Export again from Discovered". That was wrong and confusing, because a Status column is right there on the next line.
- **With that line deleted,** it said "no Status Date column".

On a Monday the export and this spreadsheet sit side by side in Downloads. The tool now recognises its own spreadsheet and says what it is. It reads nothing else differently. The fixture is `fixtures/messy/own-spreadsheet.xlsx`.

## Proof

- **Tests:** `node --test` gives 711 pass, 0 fail, up from 653. The sample's answer is unchanged (23 / 11 / 5 / 1 / 4 / 3, Dana 12 / 5 / 2). New tests cover:
  - the record, in `test/send-log.test.js`
  - the times
  - saving and broken storage
  - both ticks, the notes for another file or another date, the cards' "Already sent" line, which list Send opens on, the leave rule, and Check's line and bar
  - the report's Sent column, and the spreadsheet's column and sheet, with sends from an earlier file
  - the own-spreadsheet message, on the page and on the command line
- **Real browsers:** Chrome and Edge, with `index.html` opened from disk, re-run after the tester's fixes. The screenshots, the steps and the logs are in [`evidence/browser/sending-record/`](evidence/browser/sending-record/).
  1. **Two of three, then a reload:** both ticks come back, and no leave warning appears.
  2. **A full browser restart:** the same.
  3. **The downloaded record:**
     - The report says "Fri 18 Dec 2026, 23:13" for Dana and Mike, and "Not marked as sent" for No manager.
     - In the spreadsheet, 30 lines say "Sent …", the 9 on her own list say "Not sent yet", and the 8 on no list are blank (47 in all). The Lists sheet matches the report.
  4. **A new export for the same date:** the note names Dana and Mike with their times, their cards say "Already sent", and nothing is ticked.
  5. **The same file with the next day's date:** no ticks. Check and Send name what was sent from this file and the date to go back to.
  6. **Storage blocked:** the notice shows, and a reload brings up the leave warning.
  7. **Two tabs:** a tick in one shows in the other.
  8. **The downloaded spreadsheet dropped back in:** the new message, then the real export brings the ticks back.
  9. **A new export after all 3 were sent:** Check and Send say all 3 went out from the other file. The report and the spreadsheet from the new export say so too, with the times and the file.
  10. **The same file with another date, one list ticked for it:**
      - The record for 1 Dec shows only that list as sent.
      - Dana and Mike say "Not marked as sent", with a line naming their 30 Nov sends.
      - In the spreadsheet, 10 lines say "Sent", 30 say "Not sent yet", and 7 are blank (47 in all).

## Checking every combination

The owner then tried a case nobody had: lists marked as sent with days counted up to 18 Dec and to 19 Dec, then the same file counted up to 1 Dec. Check said "2 of 3 lists were already marked as sent for this date, from another file", which was wrong on both counts. Its wording had no case for two other dates, so it fell through to the sentence for another file.

So instead of fixing that one sentence, I wrote `qa/sending-matrix.js`. It prints every message about lists already sent: Check's notice and bar, Send's note, cards and second tick, which list Send opens on, the report and the spreadsheet. It covers 7 kinds of earlier sends, each with 0, 1 or 3 lists ticked for this date. I read all 21 cases. Besides the owner's, it found:

- **Ticking one list hid the rest on Check.** With 1 list ticked and 2 sent from another file, Check said "1 of 3 … The Send screen shows who's left", as if two were still to send. It now says the other two were already sent, and from where.
- **Send's note went stale.** It kept warning about lists she had since ticked again. With everything ticked for the new date, it still said "change the date to Mon 30 Nov". Now it covers only lists not ticked for this date. Once anything is ticked, it stops pointing back to the old date.
- **Two other files were called "another file".**
- **The report's note for another date could be untrue.** It said a list "is not shown as sent here" even when that list was ticked again for this date. It now says "this record shows only what was marked as sent with days counted up to Tue 1 Dec 2026".
- **Check's bar said "which ones are already marked as sent"** when nothing was marked for this date. It now says "which lists were already marked as sent".

The output is in [`evidence/sending-record-messages.txt`](evidence/sending-record-messages.txt). The owner's case is scenario g, in Chrome and Edge.

## A fresh first-time user

An agent that had never seen the project played the office manager through an interrupted Monday. It had only the page, the README and two exports. Its findings, and what I did about each, are in [`evidence/sending-record-test.md`](evidence/sending-record-test.md).

- **What held up:**
  - The ticks were still there after she closed the page and came back.
  - The note on a second export "stopped me from sending again".
  - The report from the morning's file "answers the owner at a glance".
- **One blocker (S10):** the report and the spreadsheet from her colleague's export said "0 of 3 lists marked as sent", though all three had gone out from the morning's file. She would have told the owner nothing went out. Fixed: the record from either file now gives the same answer.
- **Five more fixed** (S13, S7, S6, S8, S3):
  - The same file on the next day now warns.
  - Send opens on the list still to send.
  - Check's bar no longer says "Nothing is sent yet" next to a note saying 2 of 3 are.
  - Check names earlier sends.
  - The second tick says it is the same as the card's.
- **Two partly fixed (S9, S5):** she is told whether to tick. The tool can't say which lines changed between two exports, because it keeps the ticks, not the old file.
- **Not changed:** the rest are outside sending, or change a screen's layout or flow, which needs the owner's approval. The test doc gives the reason for each.
