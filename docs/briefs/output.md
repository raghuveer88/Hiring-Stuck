# Brief: output (worktree `.worktrees/output`, branch `output`)

> **Where you are:** your folder is `Hiring Stuck Project/.worktrees/output`, a git worktree on branch `output`. The folder two levels up is the **main** folder: never read code from it, edit it, or run git commands there. Work, test and commit only inside your own folder.

You are one of five Claude Code sessions building the stuck candidates tool in parallel. Your job is **what the hiring managers and the office manager actually receive**: each manager's email (as text, HTML and an Outlook draft), the spreadsheet of every row, and the printable report.

## Read first
1. `CLAUDE.md`, `DEFINITION.md` (decisions 6, 7, 9, 10, 15), `PLAN.md` sections 2 and 4.3 (your interface). Record fields are already cleaned for display (`cleanDisplay`, PLAN rule 9): show them as they are, and only HTML-escape them.
2. `docs/mockups/png/04-send.png` and `05-dana-s-email-on-a-phone.png`: the email, word for word. `docs/mockups/rendered/04-send.html` and `05-dana-s-email-on-a-phone.html` hold the exact inline styles (colors, sizes, spacing). Match them.
3. `fixtures/result-sample.js`: a complete Result for the sample at Mon 30 Nov 2026. Build and test against this. You do **not** need the engine; it is being written in parallel.
4. `settings.js`: `email` templates, `company`.

## You own (and edit nothing else)
- `src/email.js`, `src/eml.js`, `src/spreadsheet.js`, `src/report.js`
- `test/email.test.js`, `test/eml.test.js`, `test/spreadsheet.test.js`, `test/report.test.js`

For date formatting, use `formatShort`, `formatLong` and `formatDayMonth` from `src/dates.js` (PLAN 4.1). That file is being written in parallel, in the `reading` worktree. Until the merge, put a stand-in in `fixtures/stubs/dates-stub.js` (not under `test/`: Node runs every `.js` file there as a test), doing UTC maths only and clearly marked to be deleted at merge. Your modules take `dates` through the wrapper's dependencies.

If you need a change in a shared file, **stop and ask the user**.

## Build, in this order
1. **`buildEmail(list, result, settings)`** (PLAN 4.3).
   - Test that Dana's text email matches the mockup line for line:
     - the subject "Candidates waiting on a next step (as of Mon 30 Nov)"
     - the opening "Hi Dana, ..."
     - "Act now · 12", with the action headings in order and each line as `Kai Lopez · Office Assistant · Interview Scheduled since 10 Nov · 20 days`
     - flagged score rows show `Send Assessment · score 72`
     - "also applied: Plumber"
     - "Coming up this week · 5" with `stuck from Tue 1 Dec`
     - "Needs a check · 2" with `status date missing`
     - the closing line
   - Write the expected text into the test by hand, from the mockup.
   - Also test the "No manager" list: it goes to `office@example.com` and opens with a note naming the Electrician job.
   - Test Mike's email order (see the golden file `lists[1]`), the very-old section (build a small Result in the test), turning sections off in settings, a manager with no email (`to` is `''`), and names containing `<`, `&` or `"` (HTML-escaped in `html`, unchanged in `text`).
   - The `html` uses inline styles only, and a table-free layout that reads well at 390 px wide (the phone mockup).
2. **`toEml` and `mailtoLink`.** Test:
   - CRLF line endings everywhere
   - the headers `To`, `From`, `Subject` (with RFC 2047 encoding when it is not ASCII) and `X-Unsent: 1`
   - `multipart/alternative` with a proper boundary
   - UTF-8 bodies (base64 or quoted-printable)
   - mailto escaping of `&`, `?` and spaces
3. **`buildSpreadsheet(result)`.**
   - One line per row read, in row order, with set-aside and blank rows included. Each line says what happened to the row and on whose list it is.
   - A first line saying "Counted up to Mon 30 Nov 2026".
   - Make the .xlsx with `XLSX` (`require('../vendor/xlsx.full.min.js')` in Node, `root.XLSX` in the browser). Write **dates as text**, never a JS Date: SheetJS shifts Dates by the time zone (12 Nov became 11 Nov in a test).
   - Test that the row count equals `rowsRead`, plus the header and info lines, and that reading the xlsx back gives the same text.
4. **`buildReport(result, settings)`.**
   - A printable HTML page: the date used, the totals, whether all rows are accounted for, every note with its rows, every needs-check row and every set-aside row.
   - Print styles (`@media print`) are fine here, because it is a page, not an email.
   - Test that the key facts are in it.

## Done means
- `node --test` passes. Paste the summary line.
- The search in PLAN section 6 is clean for your files.
- Commit on your branch. Do **not** merge or push.
- Report back:
  - each decision you made that PLAN.md didn't cover, one line each
  - any place you had to differ from the mockup, and why
  - anything you couldn't do or didn't test
