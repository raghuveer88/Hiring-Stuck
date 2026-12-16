# Brief: reading (worktree `.worktrees/reading`, branch `reading`)

> **Where you are:** your folder is `Hiring Stuck Project/.worktrees/reading`, a git worktree on branch `reading`. The folder two levels up is the **main** folder: never read code from it, edit it, or run git commands there. Work, test and commit only inside your own folder.

You are one of five Claude Code sessions building the stuck candidates tool in parallel. Your job is to **turn whatever file she drops into a clean table, and read every date correctly.** Everything else depends on this being right.

## Read first
1. `CLAUDE.md`: the rules that never bend.
2. `DEFINITION.md`: decisions 4, 8, 12, 13 in particular. Do not change this file.
3. `PLAN.md`: section 2 (rules every file follows, including rule 9: all text cleaning comes from `src/normalize.js`) and section 4.1 (your interface, exactly).
4. `samples/discovered-sample.csv`: has three date formats: `2026-11-10`, `12 Nov 2026`, `11/12/2026`.

## You own (and edit nothing else)
- `src/dates.js`, `src/csv.js`, `src/xlsx-reader.js`, `src/columns.js`
- `test/dates.test.js`, `test/csv.test.js`, `test/xlsx-reader.test.js`, `test/columns.test.js`
- Small data files your tests need go in `fixtures/reading/`. Generate `.xlsx` test files from code in the test itself (using `vendor/xlsx.full.min.js`) rather than committing binaries, where you can.

If you need a change in any other file (for example `src/messages.js` wording, or `settings.js` column names), **stop and ask the user**. Do not edit it.

## Build, in this order, testing each before the next
1. **`src/dates.js`.** Implement every function in PLAN 4.1, and test:
   - Every accepted format, in both month-first and day-first order.
   - `25/11/2026` read month first gives `day-first-only`. `02/30/2026` gives `unreadable`. Blank, `N/A` and `-` give `missing` (blank) and `unreadable` (`N/A`, `-`).
   - Two-digit years, leap days (`2/29/2028` is fine, `2/29/2026` is unreadable), and month names in any capitals.
   - `2026-11-12T23:30:00-08:00` gives `2026-11-12`. Take the written date and never convert the time zone.
   - `daysBetween` across month ends, year ends and the US daylight-saving change (8 Mar 2026, 1 Nov 2026).
   - `countDays(..., 'working')` over a weekend. `addCountedDays` in both modes. `excelSerialToIso(46338)` is `2026-11-12`, and serial 60 is 1900's fake leap day.
   - Run the date tests under another time zone too. They must pass the same: `TZ=Pacific/Auckland node --test test/dates.test.js` and `TZ=America/Los_Angeles ...`. Paste both results.
2. **`src/csv.js`.** A small, fast CSV parser, with `readFile` dispatching by content (PLAN 4.1). Test:
   - quoted commas, `""`, newlines inside quotes, CRLF/LF/CR, BOM
   - semicolon and tab delimiters
   - rows with fewer or more cells than the header (keep them; pad short rows with `''`)
   - blank rows kept (so row numbers stay true), and no phantom row from a final newline
   - Windows-1252 text (`José` saved as ANSI)
   - an empty file, and whitespace only
   - a PDF's first bytes (`%PDF-1.7`), which gives `notSpreadsheet`
   - 100,000 rows parsed in well under a second
3. **`src/xlsx-reader.js`.** Use `XLSX` (`require('../vendor/xlsx.full.min.js')` in Node, `root.XLSX` in the browser). Read with `cellDates: false` and turn date-formatted numeric cells (check `XLSX.SSF.is_date(cell.z)`) into ISO text through `excelSerialToIso`.
   - **Trap, already found:** `XLSX.utils.aoa_to_sheet([[new Date(Date.UTC(2026,10,12))]])` stores serial 46337.75 in a UTC-6 zone, which reads as 11 Nov. Build your test workbooks with numbers plus a date format (`{t:'n', v:46338, z:'yyyy-mm-dd'}`), never JS Dates.
   - Test: a sample-like workbook, date cells, text dates, number cells (score 85 stays `"85"`), a password-protected or corrupt file (gives `unreadable`), an empty sheet, and an `.xls`.
4. **`src/columns.js`.** Implement `mapColumns`. Compare headers with `normalizeHeader` from `src/normalize.js` (shared, already written and tested). Do not write your own clean-up. Test:
   - The sample header.
   - Reordered columns.
   - An extra unknown column, which is listed in `ignored`.
   - `candidate_name`, `EMAIL ADDRESS ` and `Status-Date`, which all match (capitals, spaces and punctuation are ignored).
   - Two columns matching one field.
   - No Status column, which gives `fatal.noStatusColumn`, showing the columns found and the names looked for.
   - No name and no email, which gives `fatal.noNameOrEmail`.
   - Email only, with no name column, which is fine.

## Done means
- `node --test` passes. Paste the summary line.
- The search in PLAN section 6 is clean for your files.
- Every function in PLAN 4.1 exists with exactly that name and shape.
- Commit on your branch: `git add <your files> && git commit -m "reading: ..."`. Do **not** merge into main or push. The main session reviews and merges.
- Report back:
  - each decision you made that PLAN.md didn't cover, one line each
  - anything you couldn't do or didn't test
