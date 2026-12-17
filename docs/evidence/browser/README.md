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
