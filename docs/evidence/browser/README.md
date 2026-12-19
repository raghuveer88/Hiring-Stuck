# Screenshots from a real browser

Every screenshot here was taken by `tools/browse.js`, which drives headless Chrome or Edge with `index.html` opened straight from disk (`file://`), the way the office manager opens it. There was no server and no network. Each run reported "No errors from the page."

## `round-1/`: the tool after revision round 1 (and the further-along rule of PLAN.md 8.6), before the QA round

For the tool as it is now, see `final/` below.

Taken in Chrome on 16 Dec 2026, 1280 px wide unless marked as phone. The sample was exported on 30 Nov, so the page first warns that the file looks old.

| File | What it shows |
| --- | --- |
| 01-first-visit.png | The first visit: the "Set up once" card above the file drop. |
| 02-ready-for-the-file.png | After setup: her company's name is in the header. |
| 03-check-old-file-warning.png | The sample counted to today: 35 stuck, with the old-export warning at the top of Check. |
| 04-check-change-date.png | "Change date" opened. The box starts at the latest status change, 30 Nov, and says so. |
| 05-check-sample.png | The whole Check screen at 30 Nov: 23 / 11 / 5 / 1 / 4 / 3, all 47 rows accounted for. |
| 06-check-emails-saved.png | "Who gets which list" after typing and saving the two managers' emails. |
| 07-check-candidates-stuck.png | The Stuck total opens the 23 people in the Candidates table. |
| 08-send-dana.png | Send: Dana's email, with To, Subject, the three ways to send, and the preview. |
| 09-settings.png | Settings: her details, managers, the Hiring stages tiles, and emails. |
| 10-advanced.png | Advanced: column names, dates, matching, special rules. |
| 11-check-new-status.png | A file with a status the tool doesn't know: the stage picker shows each stage's statuses and days. |
| 12-send-missing-address.png | Send when a manager has no address yet: an email box in the To line. |
| 13-error-no-status-column.png | A file with no Status column: what was found, what was looked for, what to do. |
| 14-phone-check.png | The Excel copy of the sample on a phone-sized window (360 px): same totals. |
| 15-phone-send.png | Send on the phone-sized window. |
| 16-check-two-records.png | The card for two records of the same job: the one further along is kept, with why, next to the one set aside. |
| edge-05, edge-08, edge-09 | The Check, Send and Settings screens again, in Edge. |

In the full-page shots (05, 08, 09, 10, 13), the bar that stays at the bottom of the window shows partway down the page. That is how a full-page capture draws it. In the browser it stays at the bottom of the screen.

## The older files in this folder

`03-check-sample.png` to `07-advanced.png` and the `messy-*.png` files show the first build (commit 7cc60c5), before revision round 1. The round-1 briefs in `docs/briefs/` point to them as "how it looks today", so they are kept as they were.

## `email-why/`: the managers' email says why (after the QA round)

Taken in Chrome on 17 Dec 2026, with the sample counted up to 30 Nov.

| File | What it shows |
| --- | --- |
| send-dana-why.png | Send: Dana's email preview. Under each action heading in "Act now" is a grey "Why:" line with the reason, such as "Why: Finished the assessment, nobody has followed up". |
| dana-wu.txt | The same email as the command line writes it, with a "Why:" line under each action. |

## `final/`: the tool as submitted (after the QA round)

Taken in Chrome on 17 Dec 2026 at the final commit, with `index.html` opened from disk, 1280 px wide unless marked as phone. Every file is counted up to 30 Nov 2026, the day the sample was exported. The names and addresses typed in are made up.

| File | What it shows |
| --- | --- |
| 01-first-visit.png | The first visit: "Set up once", the file drop, and "Dates in my file are written" below it. |
| 02-upload-ready.png | After setup, with the date changed to 30 Nov. |
| 03-check-sample.png | The sample: 23 / 11 / 5 / 1 / 4 / 3, all 47 rows accounted for, both managers' emails saved, the "Things to know" cards and the Candidates table. |
| 04-send-dana.png | Send: Dana's email, with a "Why:" line under each action. |
| 05-settings.png | Settings: her details, managers, the Hiring stages tiles and the email wording. |
| 06-messy-duplicates.png | A file of tricky duplicates (`qa/files/people-dupes.csv`): exact copies, two records for one job, a shared email, the same name with no email. Each card says what was kept and why. |
| 07a-messy-mixed-date-orders.png | A file that writes dates both ways: the one date that only fits day first is under "Needs a check", and the tool doesn't guess. |
| 07b-messy-day-first-question.png | The sample with its dates written day first (`fixtures/messy/sample-day-first.csv`): Check asks "Read the dates day first?". |
| 07c-messy-day-first-switched.png | After pressing the button: the same 23 / 11 / 5 / 1 / 4 / 3 as the sample. |
| 08-messy-no-status-column.png | A file with no Status column: it stops and says what was found and what to do. |
| 09-messy-empty-file.png | An empty file: "The file is empty", nothing checked or sent. |
| 10-big-100000-rows.png | 100,000 rows: all accounted for. |
| 11-phone-check.png, 12-phone-send.png | Check and Send on a phone-sized window (390 px). |

## `sending-record/`: an interrupted Monday (revision 2)

Taken on 18 Dec 2026, after the fixes from the first-time-user test of this round (see `docs/evidence/sending-record-test.md`), in Chrome and again in Edge (`edge/`, scenarios a, b, f and g), with `index.html` opened from disk and the days counted up to 30 Nov 2026. The "Sent at" times are the computer's clock when the box was ticked. The steps that made them are in `scenarios/`, and what the page showed at each step is in the `.log` files. Run one again with `node qa/qa-browse.js docs/evidence/browser/sending-record/scenarios/<name>.json --port 9461 --out <folder> --profile <folder>`.

| File | What it shows |
| --- | --- |
| 01-send-before-any-tick.png | Send, with a "Mark as sent" under the three send buttons as well as on each card. |
| 02-send-two-of-three-sent.png | Dana ticked under the buttons and Mike on his card: "2 of 3 lists sent", "Sent at 23:13 to mike.torres@example.com". |
| 03-check-after-reload.png | After a reload and the same file dropped again, Check says "You've already marked 2 of 3 lists as sent for this file and date." No leave warning appeared. |
| 04-send-after-reload.png | Send after the reload: both ticks are back, with their times, and Send opens on No manager, the one list still to send. |
| 05-send-new-export-same-date.png | A second export of the same morning (one status changed, `export-again-same-morning.csv`): nothing ticked, a yellow note names Dana and Mike with their times, and their cards say "Already sent at 23:13, from another file." |
| 06-send-after-browser-restart.png | A new browser launch with the same profile: the ticks are still there. |
| 07-send-all-three-sent.png | The last list ticked: "All 3 lists sent", and "Download the spreadsheet or the report now to keep a record". |
| 08-own-spreadsheet-dropped.png | The spreadsheet just downloaded, dropped into Upload by mistake: "This is the tool's own spreadsheet, not a Discovered export". |
| 09-send-storage-blocked.png | A browser that blocks saving: Send says the ticks won't be kept, and a reload brings up the browser's leave warning (see `c-storage-blocked.log`). |
| 10-first-tab-sees-the-tick.png | Two tabs: a tick in the second tab shows in the first. |
| 11-check-same-file-another-date.png | The same file dropped again with the date left at the next day (Tue 1 Dec): Check says 2 of 3 lists were marked as sent from this file with days counted up to Mon 30 Nov 2026, and to press Change date and pick that date to carry on. The bar at the bottom no longer says "Nothing is sent yet". |
| 12-send-same-file-another-date.png | Send for that run: the yellow note says the same, with a link back to the date, and Dana's and Mike's cards say "Already sent at 23:13, with another date." |
| 13-send-new-export-after-all-sent.png | Scenario e: all 3 lists sent from the sample, then the second export dropped. Every card says "Already sent", and the tick by the buttons says from which file. |
| 14-send-another-date-one-ticked.png | Scenario f: Dana and Mike ticked for Mon 30 Nov, then the same file with the date changed to Tue 1 Dec, and No manager ticked for that date. |
| 15-check-two-other-dates.png | Scenario g, the owner's case: Dana marked as sent with days counted up to 18 Dec, Mike with 19 Dec, then the same file counted up to 1 Dec. Check names both dates. It used to say "for this date, from another file", which was wrong on both counts. |
| 16-send-two-other-dates.png | Send for that run: "Some lists were already sent from this file, with other dates", with each date and list. |
| 17-send-dana-ticked-again.png | Dana ticked again for 1 Dec: the note now speaks only of Mike, the one list still worth a warning. |
| downloads/ | The report and the spreadsheet downloaded after 2 of 3 lists were sent. The report's Lists table has a Sent column, and the spreadsheet has a "List sent" column and a Lists sheet. |
| downloads/new-export/ | The report and the spreadsheet from scenario e's second export. Nothing was ticked for that file, yet both say all 3 lists were sent, when, and from "discovered-sample.csv", so the record is right whichever file it was made from. |
| downloads/another-date/ | The report and the spreadsheet from scenario f, for Tue 1 Dec. Only No manager shows as sent, because it is the only list ticked for that date. Dana and Mike say "Not marked as sent": what went out were their 30 Nov lists, which had different groups. A line above the Lists table, and the spreadsheet's top line, name those 30 Nov sends. |
| export-again-same-morning.csv | The sample with one status changed, standing in for a second export. |
