# PLAN: how the stuck candidates tool is built

Approved 16 Dec 2026. `DEFINITION.md` says **what** the tool does; this file says **how** it is built, who owns which file, and the interfaces between the parts. Once approved, the interfaces below change only with the user's agreement (CLAUDE.md, rule 2).

## 1. Shape of the solution

- **One engine, two front ends.** `index.html` opens straight from the computer for the office manager. `bin/stuck.js` is a command-line version for reviewers, tests and later automatic runs. Both use the same files in `src/`.
- **Output:** one email draft per hiring manager. She reviews it and sends it herself, with "Copy and open email" (clipboard plus `mailto:`), "Copy email", or "Download draft" (an `.eml` file that desktop Outlook opens as an unsent draft). There is also a spreadsheet of every row (.xlsx) and a printable report.
  - Why: nothing to install, the data never leaves her computer, and a person sees every problem before anything goes out (DEFINITION decision 15).
- **Input:** CSV, .xlsx or .xls. Excel is read with SheetJS 0.20.3, committed in `vendor/` (Apache-2.0, `vendor/SHEETJS-LICENSE.txt`). The user approved this dependency on 16 Dec 2026. The npm 0.18.5 build is not used, because it has known security issues.
- **Fonts:** Inter (OFL) is self-hosted in `assets/fonts/`. No network, ever.

## 2. Rules every file follows

1. **No modules.** Every file in `src/` and `ui/` uses this wrapper. It works as a plain `<script>` (merging into `window.StuckTool`) and with `require()`:
   ```js
   (function (root, factory) {
     if (typeof module !== 'undefined' && module.exports) {
       module.exports = factory(require('./dates.js'), require('./messages.js'));
     } else {
       var ns = root.StuckTool = root.StuckTool || {};
       var api = factory(ns, ns);
       for (var k in api) ns[k] = api[k];
     }
   })(this, function (dates, messages) {
     'use strict';
     // ...
     return { parseDate: parseDate };
   });
   ```
   - Exported names must be unique across all files, because the browser merges them into one object. `src/index.js` does the same merge for Node.
   - A file may only use files listed **above** it in `index.html`.
2. **Dates are `YYYY-MM-DD` strings** inside the logic.
   - Day maths uses `Date.UTC` and whole days. Weekday names come from `getUTCDay`.
   - Never `getDate()`, `getMonth()`, `getDay()`, `new Date('2026-11-12')` for arithmetic, or `toLocaleDateString` on parsed data.
   - The only local-time call allowed is `todayIso()` in `src/dates.js`, used by the UI and CLI only.
   - **Never pass a JS `Date` to SheetJS.** It shifts it by the time zone: 12 Nov came back as serial 46337.75, which reads as 11 Nov. Read Excel cells as raw serial numbers and convert with UTC day maths. Write dates as text.
3. **Tests never use the real date.** Every call to `run` passes `asOf`.
4. **No silent failures.** Every `catch` turns the error into a plain-English problem the user sees. No empty `catch`, no `console.log` as the only report.
5. **Plain English on screen.** All problem wording comes from `src/messages.js`. Internal codes (flags, kinds) never appear on screen.
6. **Never drop a row** (CLAUDE.md rule 1). `totals.balanced` must be true, or Send is locked.
7. **Tests:** `node --test`, Node 18+, no dependencies. Test files are `test/*.test.js`. Data files go in `fixtures/`, and temporary stand-ins for another session's code go in `fixtures/stubs/` (deleted at merge), never in `test/`: Node 22 runs any `.js` file under `test/` as a test.
8. Files stay under about 400 lines, with small functions named for what they do.
9. **One way to clean text: `src/normalize.js`.** Every comparison goes through these functions, and no file writes its own `trim().toLowerCase()`:
   - People, jobs, statuses, managers and exact copies.
   - Column headers.
   - Scores.

   The original text is kept for display. Only the comparison uses the cleaned key.

   | Function | Used for | What it does |
   | --- | --- | --- |
   | `cleanDisplay(text)` | Every value stored on a Record (name, email, job, manager, status) | Drops invisible characters, turns any kind of space into a plain space, squeezes repeats, trims. Keeps capitals and punctuation |
   | `normalizeKey(text)` | Comparing names, jobs, statuses, managers, and the cells of exact copies | `cleanDisplay`, plus plain quotes and dashes (`O’Brien` = `O'Brien`), plus lowercase |
   | `normalizeEmail(text)` | Comparing emails | `normalizeKey`, minus all spaces, `mailto:` and a `Name <…>` wrapper |
   | `normalizeHeader(text)` | Matching column headers | `normalizeKey`, minus every space and punctuation mark (`candidate_name` = `Candidate Name`) |
   | `parseScore(text)` | The assessment score | A number, or `null` when blank or not a number. `85`, `85.0` and `85%` give 85; `N/A` and `pending` give null |

   - **No guessing.** "Jon" and "John", "Mary-Jane" and "Mary Jane", or Gmail addresses with and without dots, stay different. Merging two different people would hide a candidate, so look-alikes are flagged for her to check, never merged.

## 3. Files and owners

**Shared: changed only in the main folder, by the main session.** If a worktree needs a change in one of these, it stops and asks.

| File | What it is |
| --- | --- |
| `PLAN.md`, `DEFINITION.md`, `CLAUDE.md`, `README.md` | Docs (DEFINITION.md never changes) |
| `settings.js` | Default settings (`StuckTool.defaultSettings`) |
| `src/messages.js` | Every problem sentence the user sees (`StuckTool.messages`) |
| `src/normalize.js` | `cleanDisplay`, `normalizeKey`, `normalizeEmail`, `normalizeHeader`, `parseScore` (section 2, rule 9) |
| `src/settings-tools.js` | `mergeSettings(base, overrides)`, `checkSettings(settings)` |
| `src/index.js` | Node entry: merges every module into one object |
| `index.html` | The head, the script order and the engine block. The screens worktree owns the `#app` body and the UI script block |
| `package.json`, `.gitignore` | |
| `vendor/`, `assets/fonts/` | SheetJS and Inter, with their licenses |
| `samples/discovered-sample.csv` | The sample from Discovered, unchanged |
| `test/expected/sample-2026-11-30.json` | The hand-checked answer (section 6) |
| `fixtures/result-sample.js` | A complete Result for the sample, generated by `tools/build-result-fixture.js` from the hand-checked answer, **not** from the engine |
| `docs/brief.md`, `docs/mockups/`, `docs/briefs/` | The assignment, the approved screens, and the worktree briefs |

**Worktrees: each owns only its files.** Briefs are in `docs/briefs/`.

| Worktree (branch) | Owns |
| --- | --- |
| `reading` | `src/dates.js`, `src/csv.js`, `src/xlsx-reader.js`, `src/columns.js`, `test/dates.test.js`, `test/csv.test.js`, `test/xlsx-reader.test.js`, `test/columns.test.js` |
| `rules` | `src/records.js`, `src/classify.js`, `src/engine.js`, `test/records.test.js`, `test/classify.test.js`, `test/engine.test.js`, `test/sample.test.js` |
| `output` | `src/email.js`, `src/eml.js`, `src/spreadsheet.js`, `src/report.js`, `test/email.test.js`, `test/eml.test.js`, `test/spreadsheet.test.js`, `test/report.test.js` |
| `screens` | the `#app` body and UI script block of `index.html`, `ui/*.js`, `ui/styles.css`, `test/ui-*.test.js` |
| `messy-and-cli` | `bin/stuck.js`, `tools/make-big-file.js`, `fixtures/messy/*`, `test/e2e.test.js`, `test/perf.test.js`, `test/cli.test.js` |

## 4. Interfaces

All of these are properties of `StuckTool`.

### 4.1 Reading (`reading`)

- `readFile(fileName, data, settings)` → `{ table, fatal }`. It lives in `src/xlsx-reader.js`, because it calls both readers and a file may only use files above it; `src/csv.js` provides the CSV parser, text decoding and format sniffing (decided 16 Dec).
  - `data` is a string (CSV text) or bytes (`Uint8Array`, `ArrayBuffer` or Node `Buffer`).
  - The format is chosen from the content first, then the extension:
    - `PK\x03\x04` is .xlsx.
    - `D0 CF 11 E0` is .xls.
    - Other binary content is not a spreadsheet.
    - Otherwise the content is decoded as text: UTF-8 (BOM removed), falling back to Windows-1252 if the UTF-8 is invalid.
  - `table` is `string[][]`: every cell is a string and **not trimmed**. `table[0]` is the header. `table[i]` is spreadsheet row `i + 1`.
  - Blank rows are **kept**, as arrays of empty strings, so row numbers stay true. A final newline does not create a row.
  - CSV handling: quotes, `""` escapes, commas and newlines inside quotes, CRLF/LF/CR, and a delimiter detected from the header (comma, semicolon or tab).
  - Excel handling: the first sheet only. Date-formatted numeric cells become `YYYY-MM-DD` text, through `excelSerialToIso`. Other numbers become `String(value)`.
  - `fatal` is `null` or one of `messages.fatal.notSpreadsheet | unreadable | empty` (the file is 0 bytes or only whitespace).
- `mapColumns(headerRow, settings)` → `{ found, headers, ignored, fatal }`
  - `found` is `{ status, name, email, statusDate, manager, job, score, phone }`, each mapping a field to its column index, present only if found.
  - Headers are compared with `normalizeHeader`, which ignores capitals, spaces and punctuation. If two columns match one field, the first wins and the other is listed in `ignored`.
  - `fatal` is `messages.fatal.noStatusColumn(...)` or `noNameOrEmail(...)`.
- Date functions (`src/dates.js`):
  - `parseDate(text, order)` → `{ date: 'YYYY-MM-DD' }` or `{ problem: 'missing' | 'unreadable' | 'day-first-only' }`.
    - `order` is `'monthFirst'` or `'dayFirst'`.
    - Accepted formats:
      - `2026-11-12` and `2026/11/12`
      - `11/12/2026`, `11-12-2026`, `11.12.2026` and two-digit years (`11/12/26` is 2026)
      - `12 Nov 2026`, `12-Nov-2026`, `Nov 12 2026`, `Nov 12, 2026`, `November 12, 2026`
      - ISO with a time (`2026-11-12T22:00:00Z`): take the written date and **never convert time zones**
      - a date followed by a time (`11/12/2026 9:30 AM`): ignore the time
    - With `monthFirst`, `25/11/2026` gives `day-first-only`. With `dayFirst`, a date that only makes sense month first (`11/25/2026`) gives `unreadable` (decided 16 Dec: there is no "month-first-only" problem, and the day-first note would give the wrong advice). Impossible dates (`02/30/2026`) are `unreadable`.
  - `daysBetween(fromIso, toIso)`: whole calendar days, `to - from`.
  - `countDays(fromIso, toIso, mode)`: `mode` is `'calendar'` or `'working'` (Mon to Fri).
  - `addDays(iso, n)`.
  - `addCountedDays(iso, n, mode)`: the date `n` counted days later.
  - `excelSerialToIso(serial)`.
  - `todayIso()`.
  - Formatting: `formatShort(iso)` gives "Mon 30 Nov", `formatLong(iso)` gives "Mon 30 Nov 2026", `formatDayMonth(iso)` gives "30 Nov".

### 4.2 Rules (`rules`)

- `run({ fileName, table, asOf, settings })` → **Result**. It never throws for bad data: anything unexpected becomes `fatal` (`messages.fatal.unexpected` for an error it did not expect) or a note.

```
Result = {
  asOf, fileName, rowsRead,            // rowsRead = table.length - 1 (blank rows included)
  blankLinesSkipped, newestDate,       // a blank row: every cell is empty after cleanDisplay
  columns: { found, headers, ignored },
  fatal: null | { problem, detail, whatToDo[], columnsFound?, namesLookedFor? },
  records: [Record],                   // one per kept row, in row order
  setAside: [{ row, reason: 'exact-copy' | 'older-record', keptRow, name, job, status, statusDateText,
              email, phone, manager, score }],   // the last four added after the round-2 user test (8.5)
  totals: { stuck, comingUp, needsCheck, fine, closed, setAside, blank, balanced },
  lists: [ManagerList],                // named managers A to Z, then "No manager" last
  notes: [{ kind, headline, text, rows: [] }],
  unknownStatuses: [{ status, rows: [] }],
  unknownManagers: [name]              // managers with no email in settings
}

Record = {
  row, name, email, job, manager, status, statusDateText, phone,   // cleanDisplay of the cell, as she will see it
  statusDate,                          // 'YYYY-MM-DD' or null
  score,                               // parseScore of the cell: a number, or null
  stage,                               // a settings.stages key, or null if unknown
  group: 'stuck' | 'comingUp' | 'needsCheck' | 'fine' | 'closed',
  days,                                // counted days in status up to asOf, or null
  stuckFrom,                           // statusDate + limit + 1 counted days, or null
  reason, action,                      // from settings (score rule wording if flagged)
  checkReason,                         // messages.checkReason.<name>(...) when group is needsCheck, e.g. "status date missing"
  flags: [],                           // see below
  alsoApplied: [job],                  // the person's other kept applications
  veryOld                              // stuck and days > considerClosingAfterDays
}

ManagerList = {
  manager, email, isNoManager, noEmailYet, jobsWithoutManager: [],
  counts: { stuck, comingUp, needsCheck },   // stuck includes veryOld
  actNow: [{ action, records }],             // stuck and not veryOld
  comingUp: [Record], needsCheck: [Record], veryOld: [Record]
}
```

**Flags:**
- `status-not-updated`, `date-missing`, `date-unreadable`, `date-day-first-only`, `date-in-future`
- `status-missing`, `status-unknown`, `no-name-or-email`, `no-email`, `same-email-different-names`
- `kept-newer-record`, `kept-further-record`, `kept-later-row` (same date and stage: the later row won), `has-exact-copy`

**Note kinds** (`headline` and `text` come from `messages.note.<kind>`):
- `noManager`, `missingDates`, `unreadableDates`, `dayFirstDates`, `futureDates`
- `scoreButNotDone`, `conflicts`, `exactCopy` (or `exactCopies` when there are more than 3)
- `alsoApplied`, `sameEmailDifferentNames`, `noEmail`, `noNameOrEmailRow`
- `unknownStatus`, `noStatus`, `unknownManager`, `ignoredColumns`, `blankLines`
- `oldFile`, `veryOld`, `totalsDontAddUp`

**Rules that DEFINITION.md leaves to the build:**
- **Stuck:** `days > limit`. `stuckFrom = addCountedDays(statusDate, limit + 1)`. **Coming up:** not stuck and `daysBetween(asOf, stuckFrom) <= lookAheadDays`. **Fine for now:** everything else that is open.
- **Needs a check** applies, in this order, to:
  1. no name and no email
  2. no status
  3. an unknown status
  4. a missing date
  5. an unreadable date
  6. a day-first-only date
  7. a date after `asOf`

  `checkReason` is the first one that applies. All that apply become flags.
- **Exact copy:** every cell equal after `normalizeKey`, with the email cell compared by `normalizeEmail`. The first row is kept.
- **Same person:** the same `normalizeEmail`. With no email, the same `normalizeKey` of the name and of the job, flagged `no-email`.
- **Same job:** the same `normalizeKey` of the job title.
- **Conflict:** the same person with the same job.
  - Keep the one further along, in the order of `settings.stages`. On a tie, keep the newer status date. If still tied, keep the later row. (`matching.conflictKeep: 'newer'` puts the date first. Changed in 8.6.)
  - If either record has no readable date, keep both. They are not set aside, and the undated one goes to "Needs a check".
- **Score rule:** a status whose stage is in `rules.scoreStatuses` and a score (`parseScore` is not null; `N/A` or `pending` is not a score): treat it as `assessmentDone`, flag it `status-not-updated`, and use `rules.scoreReason` and `rules.scoreAction`.
- **Status:** matched to `settings.statuses` by name or alias, with `normalizeKey`.
- **Manager:** matched to `settings.managers` by name or alias, with `normalizeKey`. A blank manager goes to the "No manager" list, addressed to `company.officeManagerEmail` (or to the per-job person when `noManager.sendTo` is `'perJob'`). A manager not in settings, or with no email, still gets a list, with `noEmailYet: true`.
- **Order in the email:**
  - Act now: records are grouped by action. Within a group, the longest wait comes first, and ties go to the earlier row. Groups are ordered by their longest wait, and ties go to that record's earlier row.
  - Coming up: by `stuckFrom`, then by row.
  - Needs a check and Very old: by row, and by longest wait, respectively.
- **Old file note:** shown when `daysBetween(newestDate, asOf) > rules.oldFileNoteDays`.

**Decided on 16 Dec 2026, from the rules session's questions** (every session follows these, including the hand-worked answers in `fixtures/messy/expected.json`):
- **No email next to an email:** a row with no email is **not** merged with a row that has an email, even with the same name and job. Merging the wrong two would hide a candidate. A no-email row only matches other no-email rows (same name and job), and is flagged `no-email`.
- **Header plus only blank rows:** column problems are checked first (no Status column, no name or email). After that, a file with no non-blank rows gives `messages.fatal.headersOnly`.
- **Conflicts that can't be judged:** both records are kept when either has an unusable date (missing, unreadable, day-first only or in the future), or when the dates are equal and either status is unknown. Nothing is set aside, so they are not in the conflicts note. The problem record shows under "Needs a check".
- **Exact copies** compare every cell of the row, including columns the tool ignores. A short row counts its missing cells as empty.
- **newestDate** leaves out dates after `asOf`. The old-file note uses `formatShort` dates ("Thu 26 Nov").
- **Per-job mode:** rows with no manager go on the chosen person's list, and those jobs are listed in that list's `jobsWithoutManager`.
- **Lists:** every manager with at least one kept record gets a list, even one with nothing to act on. Leaving empty ones out is the email's job (`email.skipEmpty`).
- **A run that stops with a fatal problem** returns `rowsRead` and `fatal`. It has no records, lists or notes, the totals are all zero, and `balanced` is false, so Send stays locked.
- **Known risk, kept as DEFINITION decision 11 says:** the same email with different names is one person. Two people sharing a family email and applying for the same job would lead to one being set aside. It is reported (the `sameEmailDifferentNames` and `conflicts` notes) and never dropped. This is a question for the customer, listed for the write-up.
- **Closed rows with a bad date** (decided 16 Dec, from the messy-and-cli session): a Hired or Rejected row is **Closed** even when its date is missing, unreadable, day-first only or in the future. The date can't change a closed result, so the tool can still judge it. Its date flags are still set, but the date notes (`missingDates` and the others) list only rows that went to "Needs a check". Checks 1 to 3 (no name or email, no status, unknown status) still come first.
- **Wording that DEFINITION leaves open** (decided 16 Dec): dates inside notes use `formatShort` ("Mon 30 Nov"). Jobs in the `noManager` note and the No manager email are listed A to Z. Names in the `sameEmailDifferentNames` note are in row order.
- **Email wording** (decided 16 Dec, from the output session):
  - The closing keeps the `{office_manager_name}` template, so in real use it says her name. With the sample settings it reads "Reply to Office Manager.", a known difference from the mockup's "the office manager".
  - Action headings use the full action from settings in both the text and the HTML.
  - The No manager email opens "Hi Office Manager," (the full name), then `messages.noManagerEmailIntro(jobs)`, then the usual opening.
- **Decided at the first merge (16 Dec), from the messy-and-cli and output reports:**
  - The `conflicts` note says what decided each pair (`pairs[].keptBy`: `newer`, `further` or `row`). When every pair was decided the same way, it keeps the mockup sentence ("The newer record was kept for each: ..."). Otherwise it names the reason pair by pair. Before this it always said "newer", which was untrue for ties.
  - The `exactCopy` note names the **kept** row as it is written ("Ben Cole, Plumber"), not the copy's spelling. The set-aside item keeps the copy's own text for the spreadsheet.
  - The `noEmail` note lists kept rows only. A set-aside row with no email is already named in the `conflicts` or `exactCopy` note.
  - A manager not in settings is shown with the spelling of their first row.
  - The `noManager` count includes every kept row with no manager, closed ones too. Set-aside rows are not counted. With no job titles at all, the note reads "Assign them a hiring manager in Discovered."
  - The date notes list every Needs-a-check row with that date problem, even if another problem put it there first.
  - "Also applied" includes closed applications: they were real applications.
  - `buildEmail` also returns `empty: true` when a list has nothing to send. The screens and the command line skip those emails when `email.skipEmpty` is on.
  - `escapeHtml` is exported by `src/email.js`. No other file may export that name.
  - Page-only and output problems use `messages.ui` (including `spreadsheetMissing`). No problem sentence is written anywhere else.
  - The command line's own usage messages (bad options, `--help`) live in `bin/stuck.js`: they are for whoever types the command, not for the office manager. Problems with her file still come from `messages.js`.

### 4.3 Output (`output`)

- `buildEmail(list, result, settings)` → `{ to, subject, text, html }`
  - Wording and layout follow `docs/mockups/04-send` and `05-dana-s-email-on-a-phone`.
  - The `html` uses inline styles only, because email apps drop `<style>`.
  - Template words: `{as_of_date}` gives "Mon 30 Nov", `{manager_first_name}`, `{manager_name}`, `{office_manager_name}`, `{company_name}`.
  - The sections are Act now, Coming up this week, Needs a check, then "Waiting more than 45 days: consider closing these". `settings.email` turns sections on and off.
  - `to` is `''` when the manager has no email yet.
- `toEml(email, settings)` → string. CRLF line endings, `X-Unsent: 1`, From the office manager, `multipart/alternative` text and HTML, UTF-8.
- `mailtoLink(email)` → string. To and subject only; the body travels by clipboard.
- `buildSpreadsheet(result)` → `{ rows, xlsx }`
  - `rows` is `string[][]`: one line per row read, set-aside and blank rows included, each saying what happened to it.
  - `xlsx` is a `Uint8Array`. Dates are written as text, never as a JS Date.
- `buildReport(result, settings)` → a printable HTML string: the date used, the totals, every note, every needs-check and set-aside row.

### 4.4 Screens (`screens`)

- Upload → Check → Send, plus Settings and Advanced settings, matching `docs/mockups/` (PNG plus static HTML with the exact inline styles in `docs/mockups/rendered/`).
- Settings changes are saved in `localStorage` as overrides and combined with `mergeSettings`. There is a backup download and a load from a file.
- Send is locked unless `totals.balanced`.
- Design changes from the mockup need the user's approval first.
- Problems only the page has (saving settings, backups, a bad email address, copying, Send locked) use `messages.ui`. Only the preview-mode notice may live in `ui/preview.js`, because it is deleted at merge.
- Until the merge, the UI script block may load `fixtures/result-sample.js` for preview mode. That line and `ui/preview.js` are removed at merge. (Done at the screens merge: the page and the UI tests now use the real engine. The UI tests run the real sample through `fixtures/run-sample.js`.)
- Screen wording (headings, buttons, confirm questions, "Blank line, skipped") stays in `ui/*.js`, beside the markup it belongs to, matching the mockups. Anything that reports a problem comes from `messages.ui`. Damaged saved settings use `messages.ui.storageUnreadable`. A saved-settings problem (blocked or damaged) is also shown on the Upload screen, using the existing warning box. Before, it only showed inside Settings, which she may never open (rule 8).
- Notes about a single row use single-row wording ("so it is under", "1 of the 2 candidates … already has"). `test/messages.test.js` checks it.

### 4.5 Command line (`messy-and-cli`)

`node bin/stuck.js <file> [--as-of YYYY-MM-DD] [--settings my-settings.json] [--out folder]`
- Prints the summary.
- Writes `<out>/<asOf>/`: one `.eml` and one `.txt` per manager, `all-rows.xlsx` and `report.html`.
- On a fatal problem it exits with code 1 and prints the plain-English problem. Exit code 2 means a usage mistake.

## 5. Order of work

0. **Main:** shared files, briefs, golden answer and fixture. Commit, push, create the worktrees. *(Done in the setup commit.)*
1. **Parallel:** `reading`, `rules`, `output`, `screens` and `messy-and-cli`, each in its own worktree at `.worktrees/<name>` inside the project folder (`git worktree add .worktrees/<name> -b <name>`; `.worktrees/` is ignored by git and skipped by `node --test`). A session works only inside its own worktree folder. Each one runs `node --test` and reports back with the CLAUDE.md "done" list. `messy-and-cli` writes its end-to-end tests from DEFINITION.md alone. They fail until the merge, by design.
2. **Main:** review each branch, then merge in this order: reading, rules, output, messy-and-cli, screens. Run `node --test` after each merge. Fix the joins in main.
3. **Main:** verify and collect evidence in `docs/evidence/`.
4. **Main:** README, the half-page note, logs, and the video talking points.
5. Revision round after Discovered's feedback.

## 6. Tests

- **Golden:** `test/expected/sample-2026-11-30.json`, the hand-checked answer.
  - Totals: 23 stuck, 11 coming up, 5 need a check, 1 fine, 4 closed, 3 set aside. That makes 47.
  - Per manager: Dana Wu 12 / 5 / 2, Mike Torres 5 / 4 / 2, No manager 6 / 2 / 1.
  - It also fixes every record's group, days and stuck-from date, the order inside each email, and the notes that must appear. It matches the mockup screens, except for the two records for the same job (see 8.6): the mockups show 22 stuck and Mike 4 / 4 / 2.
- **Messy files** (`fixtures/messy/`). Each one must not crash, must balance its totals, and must show the expected plain-English note:
  - missing manager or status date
  - mixed date formats
  - day-first-only and future dates
  - exact copies, conflicts, two jobs, the same email with different names, no email
  - reordered columns and an extra column
  - an unknown status
  - an empty file, headers only, no Status column, no name or email column
  - not a spreadsheet
  - blank lines, quoted commas and newlines, BOM, semicolons, CRLF
  - an .xlsx copy of the sample
- **Size:** 100,000 rows in under 10 seconds (DEFINITION checklist), in Node and in the browser.
- **Before saying done:**
  - `node --test` summary line.
  - Then search the code: `import `, `export `, `type="module"`, `http` in `src/` and `ui/`, `getDate(`, and empty `catch`. Each should return nothing.
  - Also search for `toLowerCase(` in `src/` and `ui/`. Outside `src/normalize.js` it should return nothing: all text cleaning goes through that file (rule 9).

## 7. Choices made beyond DEFINITION.md

- Email wording follows the mockup's Send screen where it differs slightly from the DEFINITION table. For example, the email says "Record the interview result: offer or reject" where the table says "Record the result: offer or reject". The wording is a setting either way.
- Row numbers are spreadsheet row numbers, with the header as row 1, because she will look rows up in Excel.
- The "No manager" list uses the office manager's address from settings (`office@example.com` in the sample).
- Manager emails start empty in `settings.js`, so the first run asks for them on the Check screen, as in the mockup.
- `settings.js` dropped the alias "New Candidate": it is the same as "New candidate" when capitals are ignored. `checkSettings` caught it.

## 8. Revision round 1: clear for a first-time user

Approved by the user on 16 Dec 2026, after their own review of the working tool. What they asked for:
- saving manager emails that she can trust and understand
- the "applied for more than one job" rows and the two-records-for-one-job rows grouped together
- more informative columns on Check
- an email box in Send's "To" line when an address is missing
- stages she can add, rename and reorder as tiles, without the "whose turn" box
- every sentence and the whole flow reviewed
- a better look (the mockups are a starting point, not a limit)
- an end-to-end test as a first-time user

The engine's answers do not change. The sample still gives 22 / 11 / 5 / 2 / 4 / 3 and the emails read the same. DEFINITION.md does not change: decision 17 already makes stages, limits and wording settings, and decision 11 already makes stage order mean "further along". (Later, in 8.6, the user changed decision 11, and with it the sample's answer.)

### 8.1 Settings version 2 (replaces the stage and status shape in 4.2)

- `stages[]`: `{ key, label, limitDays, closed, reason, action }`, in the order candidates move through them.
  - `closed: true` means hired or rejected: never stuck, `limitDays: null`.
  - `reason` and `action` are what managers are told. The `turn` field is gone.
- `statuses[]`: `{ name, aliases, stage }`. A status may still carry its own `reason` and `action`, which win over its stage's (`src/classify.js`: `status.reason || stage.reason`).
- `src/settings-tools.js`:
  - `upgradeSettings(settings, defaults?)`: turns settings saved by version 1 into version 2. Settings already in version 2 come back as the same object. `engine.run`, `uiStore.combine` and `bin/stuck.js` all call it, so any old backup gives the same answer.
  - `newStageKey(settings)`: a key nobody uses, such as `"stage1"`.
  - `checkSettings` also checks:
    - every stage has a name, used once
    - every open stage has a day limit
    - `hired` and `rejected` exist and are closed
    - while the score rule is on, its stages exist (`assessmentSent` and the target `assessmentDone`)
- Built-in stages that can't be deleted, only renamed and moved: `hired` and `rejected`, plus `assessmentSent` and `assessmentDone` while the score rule is on. A stage can be deleted only when no status belongs to it, so no candidate can disappear.

### 8.2 Shared screen pieces (main folder only)

- `ui/layout.js` (`StuckTool.uiLayout`):
  - `header(opts)`: the step bar, moved here from upload.js
  - `savedLine()`: "Saved in this browser on this computer." plus "How saving works"
  - `howSaving()`, `badge(kind, text)`
  - `resultInfo(record, dates)` and `setAsideInfo(item)`: `{ kind, label, text }`
  - `resultBadge(info)`, `GROUPS`
- **One set of words and colours for each result**, used everywhere. The labels are Stuck, Coming up, Needs a check, Fine for now, Closed and **Duplicate**. "Duplicate" replaces "Set aside" on screen; DEFINITION's "set aside" is the same thing. The badge kinds are `stuck`, `coming`, `check`, `fine`, `closed` and `aside`, plus `kept` for the record that was kept.
- `ui/html.js` (`StuckTool.uiHtml`): `esc`, `icon` (more icons: search, plus, trash, grip, up, down, users, info, edit, clock, help, duplicate, check, flag, chevron), `dataTable(columns, rows, opts)`, `notice(kind, html, role)`, `emptyState(title, text)`.
- `ui/styles.css`: the design tokens and the shared components (header, buttons, forms, cards, `.action-bar`, notices, badges, chips, tables, empty states). Each screen's own styles are in `ui/css/<screen>.css`, owned by its worktree.
- `ui/store.js`:
  - `loadPrefs` and `savePrefs`: page preferences in `stuckTool.prefs.v1`, recording `setupDone` and `backupSuggested`
  - `needsSetup(settings, prefs)`: true while her email is missing or an example address and she hasn't saved her details. *(Changed at the merge: it compared the company details with settings.js, which showed the card even when settings.js held real details.)*
  - `isExampleAddress(email)` and `forRun(settings)`: an address at example.com, .org or .net can never receive mail, so the settings a run and its emails use treat hers as not set yet. *(Added at the merge.)*
  - `applyYourDetails(settings, { name, email, company })`
- `ui/app.js` gives each screen module a `ctx`:
  - `state`, `engine`, `render`, `goTo`, `rerun`, `download`, `focusById`, `applySettings`
  - `saveFixes({ emails, stages })`, which returns `{ ok, problem }` or `{ ok: false, emailProblems }`. It is shared by Check and Send, so an email typed on either screen is saved the same way.
  - `saveYourDetails(details)`, `skipSetup()` (hides the card for this visit only), `needsSetup()`, `setPrefs(patch)`
  - `state.backupTip` is true once, after the first manager email is saved. The action `backup-download` works from any screen, and `backup-tip-close` hides the tip.
- **Screen modules.** Each `ui/*-actions.js` `install(ctx)` returns `{ draw | draws, actions }`, and may add the hooks `onChange`, `onInput`, `onKeydown`, `onToggle`, `onDragStart`, `onDragOver`, `onDrop` and `onDragEnd`. Hooks are called only while that module's screen is showing. `onNewFile()` is called on every module when a new file is read, to reset its view. A dropped file is handled by app.js; other drags go to the screen.

- `tools/browse.js`: drives a real headless Chrome or Edge with `index.html` opened from disk (steps in a JSON file: open, file, click, type, drag, waitFor, shot, text, eval). Each session uses its own `--port`, so several can run at once. `--profile` keeps saved data between runs, to test a real restart. Screenshots go in `shots/`, which git ignores, and downloads in `<out>/downloads`. It closes the browser through the debugging connection and refuses to start while its port is busy, so a run never reuses a browser left running.

### 8.3 Owners for this round

| Worktree (branch) | Owns |
| --- | --- |
| `check-v2` | `ui/check.js`, `ui/check-tables.js`, `ui/check-actions.js`, `ui/css/check.css`, `test/ui-check.test.js`, `test/ui-check-tables.test.js` |
| `send-upload-v2` | `ui/upload.js`, `ui/upload-actions.js`, `ui/send.js`, `ui/send-actions.js`, `ui/clipboard.js`, `ui/css/upload.css`, `ui/css/send.css`, `test/ui-upload.test.js`, `test/ui-send.test.js`, `test/ui-clipboard.test.js` |
| `settings-v2` | `ui/settings.js`, `ui/stages.js`, `ui/advanced.js`, `ui/settings-actions.js`, `ui/css/settings.css`, `test/ui-settings.test.js`, `test/ui-stages.test.js` |

Main keeps everything else, including all of `src/`, `settings.js`, `index.html`, `ui/layout.js`, `ui/html.js`, `ui/store.js`, `ui/app.js` and `ui/styles.css`. A session that needs a change there stops and asks.

### 8.4 Order of work for this round

0. **Main:** settings version 2, shared pieces, wording in messages.js, briefs. Commit, push, create the worktrees from main. *(Done.)*
1. **Parallel:** the three sessions, each from `docs/briefs/v2-<name>.md`.
2. **Main:**
   - merge check-v2, send-upload-v2 and settings-v2 (any order: no shared files), running `node --test` after each
   - wording pass across all screens, the report and the spreadsheet ("Duplicate"), recorded in `docs/evidence/wording-review.md`
   - first-time-user test: once by main, and once by a fresh agent with no context, in `docs/evidence/first-time-user-test.md`. Fix what it finds and run it again.
   - real Chrome and Edge from disk; commit and push

### 8.5 Decisions made at the merge

- **The Check screen can change the date.** An old file's warning sits at the top of Check, with Change date (it reuses `uploadView.dateLine`), and Send repeats it. For an old file the date box starts at the file's latest change.
- **Next on Check saves typed emails** (action `check-next`), so an address typed but not saved is never lost.
- **Her own list has no closing line**, since it would ask her to reply to herself.
- **The managers' email still has no reason line.** The user chose the approved mockup over DEFINITION's "why each is stuck", so this is a known gap. (Closed later on the user's request: see 9.2.)
- **"Set aside" is "Duplicate"** in the report, the spreadsheet and the command line as well as on screen.

After the second first-time-user test:

- **The old-file warning hides once she picks a date.** It shows only while the days are counted up to today. Send gets `asOfIsToday` to decide the same way.
- **An open stage needs a next action** to be saved (`checkStages`), because it heads its group in the managers' emails. A stage may still have no status names.
- **`addStage(settings, { label, limitDays, after })`** puts the new stage after the stage chosen in "Put it after", or above the first closed stage when none is given.
- **Each `setAside` entry also carries `email`, `phone`, `manager` and `score`**, so the spreadsheet's duplicate lines keep every value from the file. Only new fields were added; nothing that used the old ones changes.
- **A needs-a-check line in the spreadsheet** says "Check this row in Discovered", or "Pick a stage for this status on the Check screen" for a new status, the same as the Check screen.

### 8.6 Two records for the same job: the one further along is kept

The user changed decision 11 of DEFINITION.md on 2026-12-16, after using the tool: of two records for the same person and job, the one further along the hiring stages is kept; on the same stage, the newer status date. A newer record at an earlier stage is most often the candidate applying again.

- `settings.matching.conflictKeep` is now `'furtherAlong'`. `'newer'` stays as the other choice in Advanced. Saved settings hold only what she changed, so anyone who never chose here gets the new rule.
- The sample's answer changes from 22 / 11 / 5 / 2 / 4 / 3 to 23 / 11 / 5 / 1 / 4 / 3. Rows 6 and 25 are kept, rows 48 and 24 set aside. Rosa Lopez (row 6, Interview Scheduled on 17 Nov) is stuck on Mike's list, and Tara Reyes (row 25, Offer Sent on 24 Nov) is coming up. The hand-checked answer was edited by hand to match.
- Each `setAside` entry for two records also carries `keptBy` (`'newer'`, `'further'` or `'row'`). The reason code stays `'older-record'`, but the words come from `keptBy` (`messages.duplicate`), so a set-aside record that is newer is never called "older": "Duplicate · earlier stage, row 6 kept".
- When the stage decides first and one of the two has a status the tool doesn't know, both records are kept, as on any tie the tool can't judge. Under the "newer" rule the date still decided first.

## 9. QA round: fixes from the QA report

A QA session tested the finished tool in its own worktree (`qa`, brief `docs/briefs/qa-test.md`) and wrote `docs/qa/qa-report.md`: 31 issues, 93 scenarios. Every issue, and what was done about it, is in `docs/qa/triage.md`. The user decided QA-1, QA-2 and QA-4, which changed DEFINITION decisions 11 and 12 on 2026-12-17. The user left the other choices to the main session, including clearer wording for decisions 7, 8 and 13.

### 9.1 Interface changes

The engine (the Result and its helpers):

- `setAside[].keptBy` can also be `'reapplied'`: a newer open record kept over a closed one further along. The kept record has the flag `kept-reapplied`.
- `result.bothKept: [{ name, job, rows, why: 'noEmail' | 'noDate' | 'unknownStatus' }]`: records the tool could not choose between, all kept. Each has the flag `kept-both-records`, and the note `bothKept` names them.
- `result.dateOrderHint: { order, example, count } | null` when the file plainly uses the other date order, with the note `dateOrder`. The Check screen shows it at the top, not under Things to know.
- New flags: `date-month-first-only` (from `parseDate`'s new problem `'month-first-only'` under day first) and `manager-means-nobody` (the record's manager is then blank). `same-email-different-names` now means two people.
- `columns.repeated: [{ field, header }]` and the note `repeatedColumn`. New notes `monthFirstDates` and `managerMeansNobody`.
- New stops in `messages.fatal`: `noStatusDateColumn`, `headersLower(row)` and `candidatesOnOtherSheet(sheet)`.
- `readFile()` also returns `otherSheets: [{ name, top }]` for a workbook (the first 10 rows of every other sheet), and `run()` takes `otherSheets`.
- `dates.onlyOrder(text)`. `parseDate` also reads a leading weekday ("Thu 12 Nov 2026") and Excel day numbers from 36526 to 73050.
- `normalize.meansNobody(value)`: N/A, none, TBD, unassigned and the like mean no manager.

Settings:

- The company details start blank. `email.includeNeedsCheck` is gone: "Needs a check" is always in the emails. A status "On Hold" (also "Paused") belongs to the On hold stage.
- `checkSettings` also checks that every day count is a whole number, that no `{placeholder}` is unknown, the addresses, and one address per manager. It lists each problem once. `looksLikeSettings` (replaced by `isSettingsBackup` in section 11), `isEmailAddress` and `FILLED_IN` are exported.

Screens and files (all shared: changed only in the main folder):

- `src/messages-ui.js` (`messages.ui`) and `src/messages-fatal.js` (`messages.fatal`, `FATAL_INTRO`), split out of `src/messages.js` and loaded right after it.
- `ui/check-notes.js` (`uiCheckNotes`: what each Things to know card holds), split out of `ui/check-tables.js`, which still exports the same names.
- `ui/app-saving.js` (`uiSaving`: saving settings, with what another tab saved), `ui/app-history.js` (`uiHistory`: Back and Forward, and the leave prompt) and `ui/stages-drag.js` (`uiStagesDrag`), split out of `ui/app.js` and `ui/settings-actions.js`.
- `uiStore.rebase(base, next, fresh)`, `sendView.unsentCount`, `sendView.inEmail`, and the header's `reachable` step.
- Upload: the date order choice. Check: the date order card, the one-file note, the label "(the day you dropped the file)", and a question when a picked date is over a year after the file.
- The command line: `--date-order month-first|day-first`.

### 9.2 Decisions made in this round

- **Dates with dots or dashes follow her date order**, like slashes (QA-17). Reading 12.11.2026 as day first by itself would be the silent switching the user ruled out.
- **A workbook with the candidates on another sheet is refused, with that sheet's name** (QA-24). The tool does not pick a sheet by itself.
- **Saving in two tabs:** this tab's changes go on top of what is saved now, managers one by one by name. When both tabs changed the same value, the one saving last wins (QA-5).
- **Two managers can't have the same address** (QA-9): one slip of copy and paste would send one manager's list to another.
- **The step bar goes forward too** once a file is read, and the browser's Back and Forward move between the steps. Closing the page asks first only while lists are unsent (QA-10).
- **The spreadsheet is compressed** (QA-19): a third of the size, faster, and 200,000 rows fit. If it still can't be made, Send says so and keeps the results.
- **The engine's own speed check allows 5 seconds** while the whole suite runs at once. Alone it takes about 2. The promise, 100,000 rows from file to emails in under 10 seconds, is unchanged in `test/perf.test.js`.
- **The CLI names drafts left from an earlier run but never deletes them** (QA-8). They are her files, and an email app may still have one open.
- **`qa/files/**` is kept byte for byte** in `.gitattributes`, like `samples/` and `fixtures/messy/`, so a fresh copy has the line endings the tester used.
- **Managers' emails say why each candidate is stuck** (the user asked for this on 2026-12-17, closing the gap noted in 8.5). Under each action heading in "Act now" comes "Why: " and the stage's reason. If the candidates under one action have different reasons, each line gives its own instead. A stage with no reason gets no empty "Why:" line. Settings now says where the reason appears.
- **The date order question counts only the dates under "Needs a check"** (`dateOrderHint.count`). It is still raised by every date that only fits the other order, but a closed candidate's date isn't under "Needs a check", so it isn't counted. Found with `fixtures/messy/sample-day-first.csv`, the sample written day first: read day first, it gives the sample's hand-checked answer record by record (`test/sample-day-first.test.js`).
- **Only the old sample address counts as "not set".** `uiStore.isExampleAddress` (any example.com address) became `isOldSampleAddress` (only `office@example.com`, which older versions shipped). An example.com address she types herself is used as typed, so Setup, Settings and Check agree. Found by the fresh-copy README test.
- **Counts are written with commas everywhere** (`messages.num`): totals, chips, email headings, notes and the command line. Row numbers stay plain, as in a spreadsheet.
- **The command line stops quietly when its output is cut short**, as when piped into `head`, instead of printing a stack trace.

## 10. Revision 2: the sending record

The reviewer's feedback: the "Mark as sent" ticks were lost on reload or close, and the report didn't record what went out, so after an interrupted Monday she couldn't tell who already had their list. Approved on 2026-12-18 with three choices by the user: a second tick beside the send buttons, a warning when another file for the same date already had lists sent, and both a "List sent" column and a Lists sheet in the spreadsheet. A fourth came up while discussing it: the tool's own spreadsheet dropped back into Upload.

### 10.1 Interfaces

- **`src/send-log.js` (`sendLog`, pure):**
  - `fingerprint(bytes)`: FNV-1a of the file's bytes plus the length.
  - `runId(fingerprint, asOf)` and `listKey(list)`: `manager:<normalizeKey>` or `no-manager`.
  - `emptyLog` and `isLog`.
  - `markSent(log, run, list, at)` and `unmarkSent(log, run, list)`, which return a new log.
  - `sentFor(log, runId)` and `prune(log, keep = 20)`.
  - `earlierRelated(log, run)`: the other runs with something sent, either another file counted up to the same date or this same file counted up to another date. Each is `{ fileName, readAt, asOf, sameFile, sent: [{ key, name, to, at }] }`, oldest first.
  - `earlierByList(earlier)` (the latest earlier send of each list), `earlierWhere(e)` ('from "export.csv"' or 'from this file, counted up to Mon 30 Nov 2026') and `earlierKind(earlier)` (`{ kind, asOf, files, days }`: `otherFile`, `otherDate` or `both`, how many other files, and this file's other dates).
  - `earlierLeft(earlier, sent)`: the earlier sends of lists not ticked for this file and date. Check and Send warn only about these.
  - `listSending(result, settings, sent, earlier)`, `sentSummary(items, count)` and `otherDateText(earlier, joinAnd)`, which the report and the spreadsheet share. `listSending` takes only the earlier sends of another file for the same date; `otherDateText` names those of this file for another date.
  - `inEmail`, `hasSomething` and `sendable`, moved here from `ui/send.js`.
  - The log's shape: `{ runs: { [runId]: { fileName, asOf, readAt, sent: { [listKey]: { name, to, at } } } } }`, with times as `YYYY-MM-DDTHH:MM` local text.
- **`src/dates.js`:**
  - `stampFrom(ms, offsetMinutes)` and `nowLocalStamp()`. These two and `todayIso()` are the only local-time calls.
  - `formatSentAt(stamp, today)` ("10:42", or "Mon 30 Nov, 10:42") and `formatStamp(stamp)` ("Mon 30 Nov 2026, 10:42").
- **`src/report.js` `buildReport(result, settings, sending)`:** "Sent to" becomes "Email address". With `sending = { sent, earlier }` there is a Sent column and "2 of 3 lists marked as sent." A list sent from another file for the same date says when and from which file. Sends of this file for another date get a line of their own above the table.
- **`src/spreadsheet.js` `buildSpreadsheet(result, sending)`:**
  - It returns `{ rows, lists, xlsx }`. There is always a "Lists" sheet.
  - With `sending = { sent, earlier, settings }`, "All rows" gets an 18th column, "List sent": "Sent <stamp>" (with the file, for another file on the same date), "Not sent yet", "Not in the email", or blank for rows on no list. Sends of this file for another date go in the top line and under the Lists table.
  - `looksLikeOwnSpreadsheet(table)` returns `{ countedUpTo }` or null.
- **`src/xlsx-reader.js` `readFile`:** it stops the tool's own spreadsheet with `messages.fatal.ownSpreadsheet(fileName, countedUpTo)`.
- **`ui/store.js`:** `SEND_KEY = 'stuckTool.sendLog.v1'`, `loadSendLog(storage)` returning `{ log, problem }`, and `saveSendLog(storage, log)` returning `{ ok, problem }`.
- **`ui/app-sending.js` (`uiSending`, shared):**
  - It exposes `newFile(bytes)`, `restore()` (after every run), `setSent(list, checked)`, `onOtherTab(event)` and `sending()`.
  - It sets `state.fileId`, `readAt`, `run`, `sent`, `earlier`, `sendLogProblem` and `sendLogKept`.
- **`ui/send.js`:**
  - `sent` is keyed by `listKey`, no longer by list place.
  - New: `shouldWarnOnLeave(unsent, saved)`, `sentSoFarText(result, settings, sent, earlier)` and `sentLabel`.
  - The email panel gets a second tick (`#sent-panel`).
  - `sendScreen` takes `today`, `earlier` and `sendLogProblem`. `cards` takes `earlierBy` and `firstShowing` takes `sent` and `earlier`.
- **`ui/check.js`:** `checkScreen` takes `sentSoFar`, shown like the one-file note, and the bar's note changes with it.
- **`ui/app.js`:** `state.showing` starts at -1 for each new file, so Send opens on the first list not sent yet.

### 10.2 Decisions

- **A run is one file and one "as of" date.** The file is known by its bytes, not its name, so "export.csv" from last week never brings back last week's ticks, and the same export dropped again does, whatever it is called. Changing the date is a different run.
- **A new file for the same date ticks nothing.** Its lists can differ, so it only warns, naming who was marked as sent, from which file and when.
- **The same file counted up to another date ticks nothing either, but it warns too.** Her date resets to today when the page is reopened, so finishing on Tuesday is the likely way in. The warning names the date to go back to.
- **On Send, a list sent from an earlier file or date is not treated as unsent.** Its card says "Already sent", and Send opens on a list nobody has had yet.
- **The report and the spreadsheet are for one file and one date** (the owner chose this on 2026-12-18, after spotting the case below). A list sent from another file for the same date is shown as sent, with that file and the time, because it is the same Monday's list: a first-time-user test found the re-export's report saying "0 of 3 sent" when all 3 had gone out. A list sent from this same file counted up to another date is not: the date changes the lists (from 30 Nov to 1 Dec, three candidates change group and one joins a list), so the record would claim the wrong list went out. Those sends are named in one line above the Lists table and in the spreadsheet's top line, and the Sent columns show only what was ticked for this date.
- **Warnings on Check and Send cover only lists not ticked for this file and date.** Once she ticks a list again, it no longer needs a warning. Once anything is ticked for this date, the note stops suggesting a return to the old date. Every combination is printed by `qa/sending-matrix.js`, and its output is in `docs/evidence/sending-record-messages.txt`.
- **The tick stays manual.** The tool can't know she pressed Send in her email app, so pressing Copy or Download doesn't tick it for her. The second tick sits right under those buttons.
- **The leave warning now shows only when the ticks can't be kept** (storage blocked or full). When they are kept nothing is lost by leaving, and the browser's "changes may not be saved" would be untrue. This replaces the QA-10 rule "while lists are unsent".
- **The record keeps the address the list went to.** The report names it when it differs from the address saved now.
- **The command line has no sending record.** Its spreadsheet keeps its 17 columns plus the Lists sheet, and its report has no Sent column.
- **The tool's own spreadsheet is recognised and explained, never read.** That is its "Counted up to" line over its exact heading, or the heading alone. The user chose this over reading it, which would hide that she picked the wrong file.
- **The record keeps the 20 runs used most recently**, so it stays small.

## 11. QA round 2: fixes from the second QA report

A second QA session, with no context of the build, tested the tool in its own worktree (`qa-2`, brief `docs/briefs/qa-test-2.md`) and wrote `docs/qa/round-2/qa-report.md`: 21 issues (1 blocker, 3 major, 13 minor, 4 cosmetic) across 175 scenarios. Every issue, and what was done about it, is in `docs/qa/round-2/triage.md`. On 2026-12-19 the user made four choices: the record keeps counts and a code per candidate, never names (R2-1); a file with blank lines on top, or with the candidates on another sheet, is read, with a note (R2-12, R2-13); the report button always downloads a file (R2-7); and taking a tick off asks first (R2-5). These changed DEFINITION decisions 12, 13 and 15.

### 11.1 Interfaces

- **`src/send-log.js`:**
  - `candidateId(record)`: 12 hex characters from two FNV-1a passes over the normalized email, name and job. A row with neither a name nor an email uses its row number.
  - `emailRecords(list, settings)` and `snapshot(list, settings)`, which returns `{ counts, rows: { stuck, comingUp, needsCheck } }`. The rows hold ids of exactly what the email held; Coming up is empty when the emails leave it out. Also `hasSnapshot(entry)`.
  - `markSent(log, run, list, at, settings)`. An entry is `{ name, to, at, counts, rows, before }`, where `before` holds up to 5 earlier sends of the same list for this run, as `{ at, to, counts }`. Entries from revision 2 (`{ name, to, at }`) still read.
  - `listChanges(entry, list, settings)` returns `{ added, gone, moved, toChanged }`, or null when nothing changed.
  - `listSending` items gain `changes`. `sentSummary(items, count, otherDateAsOf)` adds "for this file", "with days counted up to …" and how many lists have changed since they were sent.
  - `prune` also keeps the whole log under 150,000 ids. The current run is never dropped.
- **`src/send-record.js` (`sendRecord`, new):** the record's wording, shared by the report, the spreadsheet and the command line: `countsText`, `changesText`, `sentWhen`, `listColumns`, `reportCell`, `rowLookup` and `rowText`.
- **`src/spreadsheet.js` `buildSpreadsheet(result, sending, settings)`:**
  - The Lists sheet gains Sent, Sent to, What went out and Changed since.
  - Its Coming up column is left out when the emails leave it out.
  - "List sent" uses `rowText`, such as "Not sent: added to the list after it was sent …".
- **`src/report.js`:** the Sent cell uses `reportCell`, and the Coming up column follows the email setting.
- **`ui/send-record.js` (`sendRecordView`, new):** the tick lines on the cards and in the panel, "Changed since it was sent", and the link "Mark the list as it is now as sent" (`data-action="sent-again"`).
- **`src/settings-tools.js`:**
  - `isSettingsBackup(parsed)` replaces `looksLikeSettings`. `MAX_DAYS = 365`.
  - `checkSettings` also checks that each spelling belongs to one manager, that two managers don't share a name, that Status date has a column name, and that no column name is used by two columns.
- **`ui/store.js` `readBackup(text, fileName, defaults, current)`:** a file with only some parts goes on top of `current`.
- **`ui/app.js`:** `state.savedSettings` is what storage last held, the base for saving with another tab open. `state.sheet` is the sheet read. Also a day check once a minute.
- **`src/columns.js`:** `firstFilledRow(table)`, and `findHeader(table, settings)`, which returns `{ index, belowTitle }` or null.
- **`src/records.js`:** `readRows(table, found, settings, headerIndex)`. `bothKept[]` gains `closed: [{ row, status }]`.
- **`src/date-hints.js` (new, loaded before `engine.js`):** `findDateOrderHint` and `findNewestDate` (moved from `engine.js`), `findMixedDates` and `findOtherOrderNewest`.
- **The Result** gains:
  - `headerRow`, the file row the column names are on;
  - `sheet: { name, skipped } | null`;
  - `mixedDates: { order, dayFirst, monthFirst, count } | null`;
  - `otherOrderNewest: { order, newest, days } | null`.

  There are two new notes, `otherSheet` and `mixedDates`. The `oldFile` note takes the other order's newest date.
- **`readFile`** returns `sheet: { name, skipped } | null`, and `run()` takes `sheet`. There is a new stop, `messages.fatal.candidatesOnSheets(names)`.
- **`ui/check-dates.js` (`uiCheckDates`, new):** the date notices at the top of Check, moved out of `ui/check.js`.
- **Wording:**
  - `messages.allAccountedFor(n, are)` and `messages.checkOnlyOpening(asOfLabel)`.
  - `messages.ui` gains `setupEmpty`, `untickQuestion`, `markAgainLink`, `listChangedCard`, `listChangedPanel`, `listChangedSince`, `markedNotKeptHelp`, `backupHasProblems` and `backupReplaceQuestion`. `sentSoFar` takes how many lists have changed.
- **Screens:** `sendView.reportFileName(asOf)`, and the Check action `check-start-over`.

### 11.2 Decisions

- **The record keeps codes, never names** (the user's choice). The codes are enough to say "3 new candidates, 1 no longer on it". The browser's storage stays on her computer, but names stay out of it anyway.
- **A changed list can be ticked again.** "Mark the list as it is now as sent" keeps the first send under `before`, so the record shows both.
- **Sends for another date are never compared.** The date changes the lists, so "changed since" would be wrong. The summary says "with days counted up to …" whenever another date's sends are named.
- **On the page, a backup with only some parts goes on top of her current settings,** and she is asked before it loads. A file with problems loads nothing and lists every problem. An empty `{}` is not a backup.
- **Two managers can't have the same name** (a check the plan did not list). One spelling on two rows would make one list out of two.
- **The engine matches managers' own names before other spellings,** so a clash saved by an older version can't reroute a list.
- **Every day box takes up to 365 days.** Stage limits start at 0, the others at 1.
- **Blank lines above the column names are skipped; a title line still stops the file.** The CSV delimiter and the row width come from the first line with something in it. A quoted cell holding only commas (`",,,"`) is text, so its row is read and goes to "Needs a check", as before.
- **Another sheet is read only when it is plain which one:** exactly one other sheet with column names, on its first filled row. Otherwise the tool stops and names the sheets.
- **A file with dates written both ways gets no switch button,** because neither order is right.
- **The other order is offered in the old-file warning only when** every date reads both ways, the other reading is newer, and it puts no date after the chosen date.
- **The report button keeps its label,** "Download report to print". The file has its own Print button.
- **Her own list greets her by first name.** So does a list with only "Needs a check", whose opening then says nothing is waiting on a next step.
- **The midnight redraw waits** while she is in a box, or while any box holds typing she hasn't saved, because Send keeps a typed address only in its box.
- **`src/engine.js` and `ui/check.js` were split** (into `date-hints.js` and `check-dates.js`), and so were `src/send-log.js` and `ui/send.js` (into the two `send-record.js` files), to stay under 400 lines.
