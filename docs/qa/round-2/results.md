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
