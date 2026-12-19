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
