# QA round 2: results log

Written as each scenario finishes, so nothing is lost if the session stops. IDs match `plan.md`. Issues found are noted as `ISSUE:` here and written up in `qa-report.md`.

| ID | Browser | Result | Notes |
|---|---|---|---|
| M1 | Chrome | pass | Opens from disk: set-up card, drop zone, "Days are counted up to today, Sat 19 Dec 2026". No network, no console errors. |
| M2 | Chrome | pass | Name, email, company saved; company shows under the title. |
| M4 | Chrome | pass | 47 rows read, "All 47 rows accounted for"; 35 + 0 + 5 + 0 + 4 + 3 = 47. Old-export warning names Mon 30 Nov, 19 days before. |
| M6 | Chrome | pass | Date box starts at 30 Nov (latest status date). At 30 Nov: 23 stuck, 11 coming up, 5 check, 1 fine, 4 closed, 3 duplicate. My recount (`oracle2.py`) agrees on all 47 rows: group, days, "stuck from", list. |
| M7 | Chrome | pass | Emails typed on Check and "Save emails" are kept in the browser's saved settings. |
| M9 | Chrome | pass | Copy and open, Copy, Download draft and Mark as sent for all 3 lists. "All 3 lists sent. Download the spreadsheet or the report now to keep a record of what went out." |
| M10 | Chrome | pass | Spreadsheet: 47 rows + "Lists" sheet with a sent time per list. Report: totals, lists with sent times, things to know, check and duplicate rows. Both match the screen. |
| E1 | Chrome | pass | Clipboard gets HTML and plain text; same content as the preview. |
| E2 | Chrome | pass | `mailto:` carries To and Subject only; body is pasted, as the button says. No extra recipients. |
| E3 | Chrome | partly | `.eml` parses: From "Pat Office <pat@…>", To, Subject, X-Unsent: 1, plain + HTML in UTF-8. The no-manager email greets "Hi Pat Office," (full name) while managers get "Hi Dana,". |
| O1 | Chrome | pass | After all 3 sent: report and spreadsheet both say "All 3 lists marked as sent." with "Sat 19 Dec 2026, 02:36" per list. True. |
| R1 | Chrome | pass | Reopened the same profile, same file: date is back to today, but the Check screen says "All 3 lists were already marked as sent from this same file, with days counted up to Mon 30 Nov 2026. To carry on with those ticks, press Change date above and pick Mon 30 Nov 2026." After picking it, all 3 ticks are back. (She has to pick the date by hand: no one-click button.) |
| R2 | Chrome | pass | Next day (clock 20 Dec 09:15): same warning, now with the day: "Already sent Sat 19 Dec, 02:36, with another date." |
| O5 | Chrome | partly | Record downloaded at the other date (19 Dec): headline "0 of 3 lists marked as sent." then a sentence naming the 30 Nov sends. Rows say "Not sent yet". True, but the headline reads as "nothing went out". |
| R3 | Chrome | partly | Colleague's second export (Kai Lopez moved to Offer Sent, Zoe Park added): Check says "1 of 3 lists was already marked as sent for this date, from another file." Send names the file and time. ISSUE I1: the spreadsheet marks Zoe Park, who is only in the second file, as "Sent Sat 19 Dec 2026, 02:40, from "discovered-sample.csv"". |
| R3a | Chrome | fail | Second export with 3 new stuck candidates for Dana. Send screen: Dana 15 stuck, "Already sent at 02:40, from another file." and no word that her list changed. Report and "Lists" sheet: "Dana Wu 15 5 2 Sat 19 Dec 2026, 02:40, from "discovered-sample.csv"" (the sent email had 12). Rows 49 to 51 (Yara Bell, Xavi Cole, Wren Diaz) say "Sent … from "discovered-sample.csv"": false. ISSUE I1. |
| O4 | Chrome | fail | Owner reading the record after a second export is told Dana's 15-candidate list went out; it was a 12-candidate list. See I1. |
| R4 | Chrome | pass | Ticked Dana at 30 Nov, changed to 1 Dec: Check says "1 of 3 lists was already marked as sent from this same file, with days counted up to Mon 30 Nov 2026…"; Send card says "Already sent at 09:00, with another date." |
| R5 | Chrome | pass | Ticked Mike at 1 Dec, back to 30 Nov: Dana's tick back, Mike named as sent with another date. Both runs kept apart in the record. |
| R11 | Chrome | partly | One click on a ticked box removes the send from the record: no question, no undo, no trace in the spreadsheet ("Not marked as sent"). Ticking again records the new time (10:05) instead of the real send (09:00). ISSUE I2. |
| O3 | Chrome | partly | After an untick the record says Dana's list was "Not marked as sent", though it went out. True to the ticks, false to what happened. See I2. |
| R12 | Chrome | pass | Card tick and panel tick are the same control (both `data-sent=0`). Clicking the card or its name doesn't tick. |
| R6 | Chrome | pass | Two tabs, same file and date: a tick in tab A shows in tab B at once ("1 of 3 lists sent"); B's tick adds to A's; nothing overwritten. |
| R8 | Chrome | partly | Saving blocked: plain warnings on Upload and Send ("This browser can't save the Sent ticks…"); job can be finished. ISSUE I3: the line under the tick still says "Kept in this browser, so it's still here if you close the page and drop the same file again." |
| R9 | Chrome | fail | Storage full: "Save changes" in Settings shows "Saved in this browser on this computer." and empties Company, Your name and Your email back to the standard settings. The no-manager list then has no address. ISSUE I4. |
| O7 | Chrome | pass | With saving blocked, the record downloaded before closing still lists the ticks (the page tells her to download it). |
| O7 | Chrome | pass | (Checked after logging it above.) Saving blocked, Dana ticked, spreadsheet downloaded before closing: "Lists" sheet shows "Dana Wu … Sat 19 Dec 2026, 02:48". |
| E5 | Chrome | partly | "Download report to print" with a real click opens a new tab ("about:blank", titled "Stuck candidates report, Mon 30 Nov 2026") and opens the print dialog at once. No file is saved. Only when the new tab is blocked does it download an `.html`. The report itself is clear and matches the screen. ISSUE I5: the button says "Download", and the page tells her to "download the report … to keep a record", but nothing lands in Downloads. |
| R10 | Chrome | pass | The tool's own spreadsheet dropped back in: "This is the tool's own spreadsheet, not a Discovered export", with what to do. Nothing checked or sent. |
| R13 | Chrome | pass | No leave question on Upload, Check or Send while saving works (ticks are kept anyway). Asks on Settings with unsaved changes. With saving blocked and a tick made, the reload brings up "Leave site?"; staying keeps the page. |
| R14 | Chrome | partly | Reload on Send goes back to Upload and the picked date (30 Nov) is forgotten. Dropping the file again warns and names the date to pick, so nothing is lost, but it costs her the steps again. |
| R15 | Chrome | pass | Byte-identical copy named "discovered-sample (1).csv" is recognised: "1 of 3 lists was already marked as sent from this same file". |
| R18 | Chrome | pass | Start over, then the same file: "You've already marked 1 of 3 lists as sent for this file and date." (In the same session the picked date is kept.) |
