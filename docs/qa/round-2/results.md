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
| F4 | Chrome | pass | UTF-16 tab-separated `.txt` (Excel "Unicode text"): read right, 3 of 3. |
| F5 | Chrome | pass | Semicolon CSV read right. |
| F6 | Chrome | pass | `.tsv` and tab `.txt` read right. |
| F7 | Chrome | pass | UTF-8 with BOM: first column found. |
| F8 | Chrome | pass | CR-only line endings read right (CRLF checked in R15 family). |
| F9 | Chrome | pass | Commas, doubled quotes and a line break inside quotes: kept as one value each; 3 rows. |
| F10 | Chrome | pass | "The tool ignored 2 columns it doesn't use: Notes and Source." (Phone is used.) |
| F11 | Chrome | pass | "The file has no Status column", lists the columns found and the names looked for. |
| F12 | Chrome | pass | "The file has neither a name nor an email column". |
| F13 | Chrome | partly | Refused: "The file has no Status Date column". Defensible, but Advanced labels Status date "Needed to count the days" (not "Required"), the "Always on" list and the refusal page's own "The tool also stops … when" list don't mention it. ISSUE I9 (wording). |
| F14 | Chrome | pass | Full Name / Email Address / Position / Manager / Stage / Last Status Change all found. |
| F15 | Chrome | pass | Other column order: same results. |
| F16 | Chrome | pass | ` CANDIDATE_NAME `, `e-mail`, `status_date`, `hiring-manager`: all found. Unknown names (`Pipeline Stage`, `Applicant`) refused with the list of names it looked for. |
| F17 | Chrome | pass | "The file has two "Status" columns. The tool used the first one and ignored the second." |
| F18 | Chrome | pass | Title line above the header: "The column names aren't on the first row. They seem to be on row 3", with what to do. |
| F19 | Chrome | partly | A single blank first line refuses the whole file: "They seem to be on row 2, under a title line." There is no title line, only an empty one. Blank lines in the middle and rows of commas are skipped and counted. ISSUE I10. |
| F20 | Chrome | pass | Spaces around values and doubled inner spaces (`Dana  Wu`, `Offer  Sent`) matched. |
| F21 | Chrome | pass | `Phone Screen` → "Needs a check: status not recognized"; empty status → "Needs a check: no status". |
| F22 | Chrome | pass | `offer sent`, `OFFER SENT`, `HIRED` recognised; `Offer-Sent` → Needs a check (safe). |
| F23 | Chrome | pass | 31 odd dates: every impossible or unreadable one ("2026-02-30", "31/04/2026", "yesterday", "Nov 12", "0000-00-00", "2026-13-01", "29 Feb 2027", "N/A") → Needs a check quoting the text. Excel serial 46338, ISO with time or zone, "November 12, 2026", "Thu 12 Nov 2026", "11/12/26" all → 12 Nov. "12.11.2026" read month first (→ 11 Dec, after the date, Needs a check). |
| F24 | Chrome | pass | Day-first file read month first: top banner "This file seems to write dates day first, for example 25/11/2026 … Read the dates day first?" with a button. Until pressed, 03/11/2026 is 11 March (264 days); the banner says "other days may be counted wrong". |
| F25 | Chrome | pass | Dates after the counted-up-to date → "Needs a check: status date is after Mon 30 Nov". |
| F26 | Chrome | pass | 1999 date: "Stuck, waiting 10195 days: consider closing". |
| F28 | Chrome | pass | Empty file, PDF bytes named `.csv`, PNG, PNG named `.xlsx`, prose `.csv`/`.txt`: each refused in plain words, no console errors. |
| F29 | Chrome | pass | "The file has column names but no candidates". |
| F34 | Chrome | pass | Emoji, accent and 120-character file name read and shown. |
| P1 | Chrome | pass | Three copies: one kept, two "Duplicate: exact copy of row 2". |
| P2 | Chrome | pass | Same email, same job: further-along record kept; same stage → "older record" set aside; a rejected record then a new application → the newer open record kept. |
| P2b | Chrome | partly | No email, "Offer Sent" then "Rejected" for the same job: both kept; Xia Xu stays on Dana's stuck list as "Follow up on the offer". Explained ("no email, so they may be two people"), but the note says "both are on the lists" (the rejected one is closed), and Advanced says rows with no email "are matched by name and job". ISSUE I11. |
| P3 | Chrome | pass | Shared email, two names: kept apart and explained ("as a family can share an address"). `BEA@Example.com` = `bea@example.com`. |
| P6 | Chrome | pass | `mike torres` and ` Mike  Torres ` join Mike Torres. `Mike T`, `Torres, Mike` and an email address become their own lists, each asking for an email (aliases exist in Settings). |
| P7 | Chrome | pass | Dana Wu and Dana Smith kept apart; "No manager" in the cell read as blank and said so; a manager named "Pat Office" or "You" gets their own list. |
| P9 | Chrome | pass | Accents, apostrophes, emoji, Arabic and Chinese names kept exactly in the spreadsheet. |
| P11 | Chrome | pass | `<script>`, `<img onerror>`, `<b>` shown as text on screen, email, clipboard HTML (escaped). No alert, no image. `=HYPERLINK`, `+cmd`, `@SUM`, `-2+3` stored as text cells (no formulas). `{manager_name}` in data not filled in. CR/LF in a manager name doesn't reach the draft headers; file names cleaned. |
| P12 | Chrome | pass | Email-only row listed; rows with neither name nor email → Needs a check, explained. |
| T2 | Chrome | pass | See P11. |
| F1 | Chrome | pass | Sample opened and saved by Excel 16 as `.xlsx`: 47 of 47. Only difference from my recount: Nia Brown, whose "11/12/2026" Excel itself turned into the date 11 Dec 2026 (this PC's regional setting is day first); the tool reads Excel's date and flags it "after Mon 30 Nov". Not the tool's fault. |
| F2 | Chrome | pass | Same as F1 for `.xls` (97-2003). |
| F3 | Chrome | partly | Excel "CSV (Comma delimited)" (Windows-1252): accents read right (José Núñez, Zoë Müller); emoji/Arabic/Chinese were already "?" in Excel's own save. On this day-first PC Excel rewrites dates as `10-11-2026`. Sample re-saved: 17 dates "only make sense day first" (card in Things to know, no top banner because other dates like `11/18/2026` only make sense month first), and Kai Lopez `10-11-2026` silently read as 11 Oct (50 days). Accents file re-saved (all dates `01-11-2026`): every row read as 11 Jan, "Stuck, waiting 323 days: consider closing", no day-first hint at all, only "may be an old export… 342 days". ISSUE I6. With "Day first" chosen, the sample re-save comes out right or flagged. |
| F3b | Chrome | pass | Excel "CSV UTF-8": emoji and scripts kept. Same date behaviour as F3. |
| F3c | Chrome | pass | 5,000-row export round-tripped through Excel: banner "This file seems to write dates day first … 2,301 dates are under "Needs a check" and other days may be counted wrong. Read the dates day first?" 1,148 rows are miscounted until she presses it. Clear enough. |
| F4b | Chrome | pass | Excel "Unicode Text": 47 of 47, same as F3. |
| F30 | Chrome | partly | Notes sheet first: refused: "The candidates are on another sheet … move the "discovered-sample" sheet to the front, and save it." Clear, but the tool knows the sheet and still makes her edit the file. ISSUE I12 (minor). |
| F31 | Chrome | pass | `=DATE(2026,11,10)`, a formula name, a date serial formatted dd/mm/yyyy, a date-time cell and `#N/A`: dates right, `#N/A` → Needs a check. Merged title row: "The column names aren't on the first row". |
| F32 | Chrome | pass | Autofilter showing only Dana's rows: all 47 rows read (nothing hidden is lost). Not mentioned, but safe. |
| F35 | Chrome | pass | Password-protected: "looks damaged or is protected with a password." |
| S3 | Chrome | pass | Stage limit -1, 1.5, blank, "e": "These settings weren't saved yet. Please fix: The stage "Offer out" needs a day limit: a whole number of days, 0 or more." 0 accepted. |
| S4 | Chrome | fail | No upper limit: "Stuck after" 99999999999 saves, then every Offer Sent row becomes "Needs a check: the tool couldn't read this row" (console RangeError). 9999 saves and shows "stuck from" a date in 2054. ISSUE I7 (minor). |
| S5 | Chrome | pass | Delete a stage with status names: "Can't delete this stage yet. Move or remove its status names first." The score-rule stage's delete is disabled with an explanation. After removing the names and deleting "Offer out", Offer Sent rows → "Needs a check: status not recognized"; totals still 47. |
| S6 | Chrome | pass | New stage needs a next action (refused without, plain message). With one, "Phone Screen" rows are recognised (Gil Gray stuck). Moving "Offer out" to the top changes "further along": Tara Reyes keeps the other row. |
| S7 | Chrome | pass | Weekends off: my recount with --weekdays-only agrees on all 47 rows. |
| S8 | Chrome | pass | Consider closing after 10 days: "Waiting more than 10 days: consider closing these · 9". |
| S9 | Chrome | pass | Unknown placeholder refused, listing the valid ones; valid ones filled; CR/LF in a name flattened in Subject; no Bcc header; mailto encodes `&#?`; From "Pat O'Hara & Co" fine. |
| S10 | Chrome | partly | "Coming up" switched off in the email: the email drops the section, but the Send card and the Lists sheet still say "5 coming up". ISSUE I13 (minor). |
| A1 | Chrome | pass | Per-job routing: Electrician rows go to Mike. |
| A2 | Chrome | pass | Keep "most recent": newer row kept, my recount agrees (--keep newer). |
| A3 | Chrome | pass | "Also applied" note off: note gone, nothing else changes. |
| A4 | Chrome | pass | Score rule off: Nia Brown back on the 7-day assessment-sent limit. |
| A5 | Chrome | pass | Old-file note after 30 days: no note for a 19-day-old export. |
| A6 | Chrome | pass | Custom column names make a file with renamed headers readable. |
| A6c | Chrome | partly | Advanced accepts Name column = "Status" and an empty Email list with "Saved". The sample is then refused: "The file has neither a name nor an email column". No check at save. Minor (folded into I9's family: column names). |
| A7 | Chrome | pass | Advanced date order and the Upload radio stay in step; the last choice made in either place is kept after a reload. |
| F27 | Chrome | pass | 5,000 / 20,000 / 100,000 rows: all accounted for. 14–18 s each end to end; page memory 13 / 157 / 624 MB. |
| U6 | Chrome | pass | 6× slower CPU, 100,000 rows: "Reading F27-big-100000.csv…" shows within 40 ms; done in about 20 s; search over 100k rows 822 ms. |
| S13 | Chrome | pass | "Go back to the standard settings" asks first ("…Download a backup first if you might want them again."). Cancel keeps 30; OK restores 45, empties the details, storage key removed. Note: it also wipes the set-up details (name, email, company), which the warning doesn't say. |
| S14a | Chrome | pass | "Download a backup" saves `stuck-candidates-settings-2026-12-19.json` (5 KB): details, managers, stages, emails. No candidate data in it. |
| S14b | Chrome | pass | Load the tool's own backup (company changed to "Restored Co", close after 12): applied at once and saved. No question before it replaces what's there (unlike "Go back to the standard settings", which asks). |
| S14c | Chrome | pass | Cut-off JSON, empty file, the CSV renamed .json: ""broken.json" isn't a settings backup from this tool, so nothing was changed. Choose the file you saved with "Download a backup"." |
| S14d | Chrome | fail | A JSON file from somewhere else (`{"name":"my-app","version":"1.0.0","dependencies":{}}`, saved as `S14-not-a-backup.json`): taken as a backup with no message except "✓ Saved in this browser on this computer." Her company, name, email, both manager emails and her own change (close after 20) are gone; stored settings are now that foreign file. Check then says "2 managers' emails are missing… Your own email isn't set yet". A JSON with only a company section does the same to managers and rules. ISSUE I14. |
| S14e | Chrome | partly | Backup with a bad manager email or an unknown `{nope}` placeholder: refused, "These settings weren't saved yet. Please fix: "not-an-email" doesn't look like an email address." But the form still shows the old values, so there's nothing on screen to fix; and the -4 day limit in the same file isn't mentioned. Minor. |
| S14f | Chrome | pass | "version": 99 backup loads without comment (fine). 14 MB backup with 200,000 managers: "Using your changes until this page is closed. They aren't saved in this browser." Honest. |
| S2a | Chrome | pass | `S2-manager-spellings.csv`: "mike torres", "DANA WU", "Dana  Wu" (two spaces), " Dana Wu " go to the right manager. "Mike T", "M. Torres", "Dana Wu." each get their own list marked "No email yet", so she would notice. |
| S2b | Chrome | pass | Other spellings "Mike T, M. Torres" merge those rows into Mike's list. Manager email "dana@" refused: ""dana@" doesn't look like an email address. Check it and try again." "Dana.Wu@Acme-Homes.TEST " stored trimmed and lower case. Adding a blank manager and leaving asks "Your changes aren't saved yet. Leave without saving them?" |
| S2c | Chrome | fail | The same other spelling on two managers ("Mike T") saves without a word; the first manager in the list gets those rows. Worse: "Mike Torres" typed as one of Dana's other spellings saves ("✓ Saved"), and Mike Torres disappears from the lists. Check says "Every email address is filled in", Dana gets 17 stuck, 9 coming up, 4 need a check (her 12 + Mike's), Send shows "0 of 2 lists". Mike gets no email and nothing says so. ISSUE I15. |
| S16 | Chrome | pass | Two tabs on Settings: tab B saves "close after 20"; tab A (no typing) shows 20 at once. With unsaved typing in tab A, A keeps her typing and its save keeps B's 20 too. Nothing lost. |
| S17 | Chrome | fail | Sample, 30 Nov, Dana ticked (her email: 12 stuck, 5 coming up). Then Settings: "New application" 1 day, "Interview booked" 30 days, save, back. Send: "Dana Wu … 10 stuck 2 coming up 2 need a check · Sent at 03:32", no note that her list changed after it was sent. Spreadsheet: Kai Lopez, Ana Patel, Sam Santos (stuck in the email she sent) now "Fine for now", "Not on a list", List sent blank; Eli Kim and Marco Garcia (in the email as coming up) the same. Lists sheet: "Dana Wu 10 2 2 Sat 19 Dec 2026, 03:32". Same cause as I1: the record shows today's list, not the one sent. Added to I1 as a second way in. |
| S12 | Chrome | pass | Unsaved change, "Back to the steps": "Your changes aren't saved yet. Leave without saving them?" Cancel keeps her value; OK drops it. Closing or reloading the tab warns. Advanced "Cancel" asks the same and puts the old value back. Advanced → "Back to Settings" carries the change over with "Changes not saved yet." |
| S18 | Chrome | pass | Arrow down stops at 0, arrow up counts up. Typed "455" in "consider closing" saves (no upper limit; see I7). |
| M11 | Chrome | pass | One profile, fake clock. Mon 30 Nov 09:00: sample, all three ticked ("All 3 lists sent"). Mon 7 Dec 09:05: page opens on Upload with "today, Mon 7 Dec 2026"; `week2-export.csv` → emails remembered ("Every email address is filled in"), Send "0 of 3 lists sent". Recount: 20 of 20 agree. |
| M12 | Chrome | pass | Mon 14 Dec: `week3-new-manager-new-status.csv`. "1 manager's email is missing" (Lee Chang, "No email yet"). "New statuses in this file… Phone Screen (Row 23) Pick a stage" right on Check, with each stage's status names and days. Lee's Send card: "There's no address yet, so the email will open without one. Type Lee's email above, or add it in your email app." Old-file note: "latest status change is Thu 10 Dec, 4 days before" (true for my file). Recount 22 of 22 agree. |
| M3 | Chrome | pass | "Skip for now", then the sample: "Your own email isn't set yet: add it in Settings." No-manager list: "You … No email yet · Add your email in Settings"; Send: "Your email isn't set yet". Draft opens with no To and greets "Hi,". The set-up card comes back after a reload (as "for now" suggests). |
| M5 | Chrome | pass | A real drag onto the drop box, or anywhere on the Upload screen, reads the file. Dropping a file on Check or Send is ignored: the page doesn't open the CSV or lose her work (no message, but the file name on screen stays the old one). |
| M8 | Chrome | pass | Next with no emails is allowed; Send shows "No email yet" on each card and "There's no address yet, so the email will open without one." |
| M14 | Chrome | pass | Upload ↔ Check ↔ Send by the stepper: picked date ("Mon 30 Nov 2026 (a date you picked)"), typed email and a tick are all kept. "Next" saves an email typed on Check even without "Save emails". |
| M13 | Chrome | partly | "Start over" asks nothing. An email typed on Check but not saved (Mike's) is gone after Start over; one already carried through "Next" is kept. The picked date is kept. Minor: Start over could save typed emails as Next does, or ask. ISSUE I16 (minor). |
| R17 | Chrome | fail | Dana ticked (to dana.wu@acme-homes.test), then Send "Change Dana's email" → dana.new@acme-homes.test, Save. The browser keeps `"to":"dana.wu@acme-homes.test"` in its record, but the Send card and the spreadsheet's Lists sheet say "Dana Wu · dana.new@acme-homes.test · 12 5 2 · Sat 19 Dec 2026, 03:38": the record names an address the email never went to. No note on screen. Same cause as I1 (third way in). |
| R19 | Chrome | pass | "Mark as sent" without opening or copying the email is allowed and recorded. |
| R20 | Chrome | pass | Profile from M11, clock Mon 7 Dec: the 30 Nov file dropped again. Check: "All 3 lists were already marked as sent from this same file, with days counted up to Mon 30 Nov 2026. To carry on with those ticks, press Change date above and pick Mon 30 Nov 2026." plus the old-file note "7 days before". Send names each list and time "(Mon 30 Nov, 09:00)". Clear. |
| R21 | Chrome | pass | 15 fast clicks on Mike's tick (ends ticked), reload, same file and date: ticked, "1 of 3 lists sent". |
| R16 | Chrome | pass | Dana ticked from the CSV; the same data saved by Excel as `.xlsx` (date 30 Nov): "1 of 3 lists was already marked as sent for this date, from another file…" and on the card "Already sent at 03:39, from another file." Not shown as sent; warned. (The record then has I1's problem.) |
| R7 | Chrome | partly | Not a real private window: the driver uses a new throwaway profile each run, which behaves the same for storage (works for the session, gone after). Saving-refused is covered by R8. |
| O2 | Chrome | pass | Spreadsheet headline "1 of 3 lists marked as sent."; Lists sheet "Not marked as sent" for the others. |
| O9 | Chrome | pass | Clock Sun 6 Dec 23:59:20: Dana ticked at 23:59; clock moved to Mon 7 Dec 00:00:40, Mike ticked. Send: "Sent Sun 6 Dec, 23:59" and "Sent at 00:00"; record and Lists sheet "Sun 6 Dec 2026, 23:59" / "Mon 7 Dec 2026, 00:00" (local time, right days). The run stays counted to Sun 6 Dec. |
| D3 | Chrome | partly | Check left open over midnight still says "Days counted up to Sun 6 Dec 2026 (today)" until she does something; then "(the day you dropped the file)", which is right. Cosmetic, and only at midnight. |
| O6 | Chrome | pass | Two tabs: see R6 (ticks show in the other tab at once). |
| O8 | Chrome | pass | Report downloaded before any tick: "0 of 3 lists marked as sent." and "Not marked as sent" on each line; after ticks it names the time (see O5). |
| E6 | Chrome | partly | No-manager draft: From "Pat Office <pat@acme-homes.test>", To herself, opening explains "The Electrician job has no hiring manager…". But it greets "Hi Pat Office," (full name); managers get "Hi Dana,". Cosmetic. ISSUE I17. |
| E7 | Chrome | partly | `E8-200-for-dana-and-check-only.csv`: Olga Check has only two rows to check. Her email opens "Hi Olga, these candidates have been waiting on a next step as of Mon 30 Nov. Longest wait first." then only "Needs a check · 2". The opening doesn't fit a list with nothing waiting. Cosmetic (I17). |
| E8 | Chrome | pass | Dana with 200 candidates: mailto is short (address and subject only), the list goes to the clipboard (12,946 characters as plain text, 62,574 as HTML), so the email app is not overloaded. "Act now · 91", "Waiting more than 45 days: consider closing these · 109". |
| E9 | Chrome | pass | 109 to close: my count of rows over 45 days old in that file is 109. Also see S8. |
| E10 | Chrome | pass | Sample, 30 Nov: 47 rows in the file = 47 on screen = 47 in the spreadsheet = 47 in the report (23 + 11 + 5 + 1 + 4 + 3). The three drafts hold 39 candidate lines = 23 stuck + 11 coming up + 5 to check. |
| D1 | Chrome | pass | Clock Mon 21 Dec 08:30: "Days are counted up to today, Mon 21 Dec 2026."; a file whose latest change is 21 Dec gets no old-file note. |
| D2 | Chrome | pass | Los Angeles, Auckland, Kiritimati (+14), Pago Pago (-11): recount 47 of 47 agree in each. Where the local day and the UTC day differ (Kiritimati Mon 21 Dec 01:00 = Sun 20 Dec UTC; Pago Pago Sun 20 Dec 23:00 = Mon 21 Dec UTC), "today" and the record's times are the local ones. |
| D4 | Chrome | pass | `D4-year-end.csv` counted to Mon 4 Jan 2027: 15 of 15 agree. |
| D5 | Chrome | pass | `D5-leap.csv` to Tue 7 Mar 2028: 29 Feb 2028 (both ways of writing) counted right; 29 Feb 2027, 30 Feb, 31 Apr, month 13 and month 00 → "Needs a check: status date "2027-02-29" can't be read". 10 of 10 agree. |
| D6 | Chrome | pass | New York time zone, `D6-dst.csv`, counted across the November and March clock changes: 4 of 4 agree, no day lost or gained. |
| D7 | Chrome | pass | Status date after the counted-up-to day: "1 status date is after Sun 20 Dec. A status can't change in the future, so it is under "Needs a check". Row 2." |
| D8 | Chrome | pass | Empty box: "The date box was empty. Pick a date, or press Cancel to keep the date you had." 30 Feb can't be entered. Year 2062: "Is Thu 30 Nov 2062 the date you meant? It is 13,149 days after the latest status change in the file…". Years 0001 and 9999 are accepted (with the future-date note for 0001). No limit, but the warnings make a slip visible. |
| D9 | Chrome | pass | Weekends off, counted across Christmas and New Year to 4 Jan 2027: 15 of 15 agree with my weekdays-only recount. Note for the owner: Christmas Day and New Year's Day are counted as working days; the Settings screen only offers "weekends". |
| D10 | Chrome | pass | Browser language set to en-GB and de-DE: dates still read month first as chosen; 47 of 47 agree. |
| U1 | Chrome | pass | Keyboard only: Tab order on Upload (Settings, set-up fields, Skip, Save, Choose a file, Change date, date order), Check (Change date, the six totals, email boxes, Save emails, Things-to-know cards), Send (each card then its tick, downloads, email buttons). Enter on "Next" and on a card works; Space ticks. Focus is visible (a 3px ring) everywhere I looked. After opening a card, reaching "Copy and open email" takes about 10 Tabs. |
| U2 | Chrome | pass | 360 × 800: every screen fits the width (page 345 px wide); the Candidates table scrolls inside its box; sticky Start over / Next bar doesn't cover the buttons. |
| U3 | Chrome | pass | 1024 × 600: same; on Settings the sticky "Save changes" bar covers the help text under Your details until she scrolls (no control hidden). |
| U7 | Chrome | pass | Every visible control on every screen has a name a screen reader can read (10, 6, 31, 19, 123 and 24 controls). |
| U8 / M15 | Edge | pass | Whole Monday job in Edge 9707, real drag and drop: same totals, drafts, ticks ("All 3 lists sent"), spreadsheet and report; recount 47 of 47 agree. |
| T1 | Chrome, Edge | pass | 184 runs end with the driver's "No network requests."; none reported a request. |
| T4 | Chrome | partly | The same email for Dana and Mike is refused: "Dana Wu and Mike Torres have the same email, dana.wu@acme-homes.test. Each manager needs their own…" (Next then goes on with neither saved, and Send shows "No email yet", which is safe). Her own email on a manager is allowed. But see I15: another manager's name as an "other spelling" sends his list to the wrong person; and I1/R17: the record names the wrong address. |
| T5 | Chrome | pass | Every test file in the batches either says "All N rows accounted for" or is refused with "can't be used yet… Nothing has been checked or sent". No partial totals anywhere. |
| T6 | Chrome | pass | A valid backup with `<img onerror>`, `<script>`, `<b>` and a `javascript:` link in the company, names, a next action and the closing line: shown as text on screen, header, report (escaped), draft HTML (escaped) and From name. No image, script, alert or link. |
| T7 | Chrome | pass | After a full run the browser keeps only: set-up done, the settings (company, her details, managers' names and emails), and per file and date the file name, time read and, per list, name, address and time ticked. No candidate names, emails or statuses; no cookies or session storage. Note: because the list itself isn't kept, the record is rebuilt from the current file and settings (the cause of I1). |
| C1 | CLI | pass | No arguments: "Say which file to check, for example: node bin/stuck.js export.csv"; `--bogus`: "The tool doesn't know the option "--bogus"."; missing file: "couldn't find the file … Check the name and the folder."; a folder: ""out/qa-2/files" is a folder. Give the export file itself…". Each with the --help hint, exit 2. |
| C2 | CLI | pass | Sample `--as-of 2026-11-30`: same totals, lists and notes as the page; 8 files in `<out>/2026-11-30/`; my recount of all-rows.xlsx: 47 of 47 agree. |
| C3 | CLI | pass | `--as-of 2026-02-30`, `monday`: ""monday" isn't a date the tool can use. Write it as year-month-day, for example 2026-11-30."; empty: "The option --as-of needs a value after it." Exit 2. |
| C4 | CLI | pass | `--date-order sideways`: ""sideways" isn't a date order the tool knows. Use month-first or day-first." Exit 2. |
| C5 | CLI | partly | A page backup is used (weekends off, close after 30: recount with weekdays-only agrees, 47 of 47). Broken JSON: "isn't a settings backup the tool can read. Use the file saved with "Download a backup"."; missing: "couldn't find the settings file". But the foreign `{"name":"my-app",…}` JSON is taken without a word and the standard settings used, exit 0 (same cause as I14; harmless here). |
| C6 | CLI | pass | New nested folder and a path with spaces: created. An existing file as `--out`: "The results couldn't be saved in "out\qa-2\cli\c6-file.txt\2026-11-30". Check that the folder can be written to, then try again." Exit 1. |
| C7 | CLI | pass | 55 odd files (F, P and Excel-saved): the command line and the page agree on every one (accounted-for count or refusal). |
| C8 | CLI | pass | Second run into the same folder overwrites; with fewer managers it says "This folder also has drafts from an earlier run: lee-chang.eml and lee-chang.txt." |
| C9 | CLI | pass | Using the page's own backup, the CLI's three .eml drafts are identical to the page's (headers, plain text and HTML). |
| C10 | CLI | pass | Exit 0 on success, 2 on a usage mistake, 1 when the file can't be used or results can't be saved. |
| P4 | Chrome | pass | `P4-P8-P16.csv`: one person, three jobs, three managers: each manager gets their line; "Also applied for" right on each. |
| P5 | Chrome | pass | No manager and her own email missing: see M3 ("Your own email isn't set yet: add it in Settings"). |
| P8 | Chrome | pass | An email (`mike.torres@acme-homes.test`) and "Torres, Mike" in the Hiring Manager column: each becomes its own list, name kept as written, "No email address yet". Not mangled, and visible. |
| P10 | Chrome | partly | 300-character name and job: all 2 rows accounted for, but the Candidates table row grows to a whole screen of blank space and the other columns are pushed out of view. Cosmetic. ISSUE I19. |
| P13 | Chrome | pass | Manager email "dana wu@x", "dana@", "dana@acme", "dana@@acme.test", two addresses with ";": each refused, ""dana@acme" doesn't look like an email address. Check it and try again." |
| P14 | Chrome | pass | See T4. |
| P15 | Chrome | pass | See P7: a manager named "Pat Office" or "You" gets their own list, not merged with hers. |
| P16 | Chrome | pass | "Case.Mail@Example.COM" and "case.mail@example.com" for the same job: one person, earlier stage set aside. |
| F33 | Chrome | pass | Two files dropped at once: "Drop one file at a time. Only one.csv was read." (Also: "All 1 rows accounted for", a small grammar slip. ISSUE I20, cosmetic.) |
| S1 | Chrome | partly | Set-up "Save" with nothing typed: "Saved in this browser on this computer." and the card never comes back (unlike "Skip for now"); she is told later that her email isn't set. ISSUE I18 (minor). Name of only spaces is kept as spaces; the emails then have no "Reply to" line. A 285-character company with no spaces runs off the header and adds a sideways scroll bar (I19). |
| S15 | Chrome | pass | M11 and M12 are separate browser starts on one profile a week apart: settings, emails and the record are kept. |
| T3 | Excel 16 | pass | The tool's spreadsheet from `P11-code-like.csv` opened in real Excel: 0 formula cells on both sheets; `=HYPERLINK(…)`, `+cmd|' /C calc'!A0`, `=1+1`, `-2+3`, `@SUM(A1)` all shown as plain text. |
| E4 | Chrome | pass | Spreadsheet against the screen: groups, days and lists agree with my recount (M-full) and with the screen's totals (E10); the "List sent" column and Lists sheet follow the ticks (but see I1). |
| S10 (re-run) | Chrome | partly | Correction to the S10 line above, re-run with exact steps: with "Coming up this week" switched off and saved, Check and the Send cards drop coming-up ("Dana Wu 12 stuck 2 need a check"), and the email has no Coming up section. Only the record still counts it: Lists sheet "Dana Wu · 12 · 5 · 2 · Sat 19 Dec 2026, …" for a list that went out with no coming-up candidates. I13 stays, narrower. |

## Section 6 re-checks (after reading triage.md)

| ID | Browser | Result | Notes |
|---|---|---|---|
| X5 | Chrome | pass | QA-5: tab B on Settings opened first; tab A saves both emails on Check; tab B saves "close after 20". Stored: both managers' emails kept, and close after 20. |
| X10 | Chrome | pass | QA-10: browser Back on Send → Check, Back again → Upload, Forward → Check. |
| X12 | Chrome | pass | QA-12: after "Skip for now" focus is on "Choose a file"; the next Tab shows a ring. |
| X9 | Chrome | pass | QA-9: same email for Dana and Mike in Settings: "These settings weren't saved yet. Please fix: Dana Wu and Mike Torres have the same email…". CLI with such a backup: "have problems, so nothing was checked", exit 2. |
| X14 | CLI | pass | QA-14/17/23/30 with `X-triage-checks.csv`: "N/A", "-", "Unassigned", "none" → own list, with a card naming them; `12.11.2026` and `12-11-2026` → after the date when month first, 12 Nov when day first; unknown status: "Add this status to a hiring stage in Settings"; José Núñez → `jose-nunez.eml`. |
| X21 | CLI | fail | QA-21: bad values ("needs a day limit", "not-an-email") and `{nope}` refused, both problems listed; but `foreign.json` (`{"name":"my-app",…}`) and a JSON with only a company section are used without a word, exit 0. ISSUE R2-21. |
| X29 | Chrome | pass | QA-29: "dana@" on Check: "1 address needs fixing before it can be saved: see the message under the box." |
| X31b | Chrome | pass | QA-31b: saving blocked: "Address in use for now, not saved". |
| X22 | Chrome | pass | QA-22: "Suggest closing a candidate who has waited more than [45] days" under Hiring stages; Things to know "waited more than 45 days since the status last changed". |
| X27a | Chrome | partly | QA-27: storage full from the start, set-up typed, Settings "close after 20" saved: "Using your changes until this page is closed. They aren't saved in this browser." and "Your settings couldn't be saved just now…" (fixed words). But Company, name and email are blank after the save. |
| X27b | Chrome | pass | Details and emails saved first, storage full later, then a change saved: the fixed words, nothing lost. |
| X27c | Chrome | fail | R9's exact steps again (only "Your email" retyped): "✓ Saved in this browser on this computer." beside "Using the standard settings. You haven't saved any changes yet."; fields blank. QA-27 is back in this path (R2-2). |
| X28 | Chrome | pass | QA-28: 360 × 800, a box reached by Tab or tapped sits above the Save bar (e.g. bottom 364, bar top 726). |
| X19 | Chrome, CLI | pass | QA-19: 200,000 rows: page "All 200,000 rows accounted for", lists cut with "and 20,189 more", spreadsheet 55.6 MB downloaded; CLI 28 s, 51 MB. |
