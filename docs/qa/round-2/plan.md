# QA round 2: test plan

Tester: a QA engineer new to the project, testing from the outside only.
Started: Sat 19 Dec 2026, 02:32 (computer clock, US Central time).

## What I know, and from where

Only from the brief (`docs/briefs/qa-test-2.md`), the page itself, the command line's `--help`, the files they produce, `samples/discovered-sample.csv`, and the header comments of `qa/qa-browse.js`. No source, specs, tests, earlier QA files or git history.

**The spec I test against** is what the page says about itself:

- **Settings, Hiring stages:** nine stages, top to bottom, each with "Stuck after N days". "Stuck after 5 days" means stuck from day 6 with no change. The standard limits:

  | Stage | Status names in the file | Stuck after |
  |---|---|---|
  | New application | New candidate, New, Applied | 7 |
  | Assessment sent | Send Assessment, Assessment Sent | 7 |
  | Assessment done | Assessment Completed, Assessment Complete | 2 |
  | Interview invited | Interview Requested, Interview Invited | 2 |
  | Interview booked | Interview Scheduled, Interview Booked | 7 |
  | Offer out | Offer Sent, Offer Made | 7 |
  | On hold | On Hold, Paused | 30 |
  | Hired | Hired | closed |
  | Rejected or withdrawn | Rejected, Withdrawn | closed |

- **Settings, other rules:** count Saturdays and Sundays (or only Monday to Friday); suggest closing after 45 days ("consider closing these" at the end of each email); "Coming up this week" looks 7 days ahead; skip managers with nothing to report; email subject, opening and closing with `{manager_first_name}`, `{manager_name}`, `{as_of_date}`, `{office_manager_name}`, `{company_name}`.
- **Advanced:** columns found by name in any order; accepted column names per field; `11/12/2026` read month first or day first, while `2026-11-12` and `12 Nov 2026` are "always read correctly"; same email means same person, no email means match by name and job; two records for the same job keep "further along" or "most recent"; "also applied"; the score rule (a score in "Assessment sent" counts as "Assessment done"); warn when the file looks old (3 days); no-manager rows go to me or to a chosen person per job.
- **"Always on"**, which no setting can turn off:
  1. Every row is counted. If the totals don't add up, Send is locked.
  2. An unknown status, or a missing, unreadable or impossible date, always goes to "Needs a check".
  3. Exact copies are always merged and reported.
  4. A file needs a Status column, and a name or an email column.
- **The page's promises:** "Your file is read on this computer. Nothing is uploaded." "Nothing is sent for you." "The tool remembers your choice." Ticks come back if she drops the same file again. A second export or a changed date warns her about lists already sent. The spreadsheet and report tell the owner which lists went out, and when.

## How I test

- **Driver:** `qa/qa-browse.js` with headless Chrome 159 and Edge 159, page opened from disk. Ports 9701 to 9760. One `--profile` folder per "computer" when a test needs saving across restarts.
- **Helpers I write** (all under `qa/round-2/`):
  - `run.sh`, which runs one scenario and keeps its log in `out/qa-2/<scenario>/`
  - `mk.py`, which builds step lists
  - `make_files.py`, which makes the test files
  - `oracle2.py`, my own recount of every row from the Settings rules above, compared row by row with the tool's spreadsheet
  - small checkers for the `.eml`, `.xlsx` and report outputs
- **Excel 16** is driven from PowerShell to save files the way she would: `.xlsx`, `.xls`, CSV, CSV UTF-8, Unicode text.
- **"Today"** is Sat 19 Dec 2026 unless a scenario fakes the clock. Day counts are checked with the date set explicitly.
- **Results** go into `docs/qa/round-2/results.md` as each scenario finishes, and are committed in batches.
- **Evidence:** a screenshot or output file for every issue, copied into `docs/qa/round-2/evidence/`. Test files the report cites go in `docs/qa/round-2/files/`.

Severity, as the brief defines it: blocker (a wrong or lost result, or she can't finish), major (likely to mislead or cost real time), minor, cosmetic.

## Scenarios

IDs are stable, so results and issues can point at them. "Expect" is what the page's own words promise.

### M. The Monday job (first visit to last email)

| ID | Scenario | Expect |
|---|---|---|
| M1 | First visit, empty browser: open from disk | Set-up card, drop zone, today's date; no network; no console errors |
| M2 | Set up once: name, email, company, Save | Header shows company; saved for next time |
| M3 | "Skip for now", then do the whole job | No-manager rows still go somewhere she can see; she is told her email is missing |
| M4 | Upload the sample with "Choose a file" | 47 rows; totals add up; old-export warning (30 Nov vs 19 Dec) |
| M5 | Upload by a real drag and drop onto the drop zone | Same as M4 |
| M6 | Change the date to Mon 30 Nov from the warning | Totals recounted; every row matches my oracle |
| M7 | Type the managers' emails on Check, "Save emails" | Saved; shown on Send; remembered next week |
| M8 | "Next: the emails" with no manager emails typed | Either blocked with a plain reason, or Send says clearly what's missing |
| M9 | Send every list: Copy and open, Mark as sent, for all 3 | "3 of 3 lists sent"; a clear end point |
| M10 | Download spreadsheet and report at the end | Both match the screen and the file |
| M11 | Week 2 (same browser profile, clock +7 days, a new file) | Emails and settings kept; last week's ticks not shown for the new file |
| M12 | Week 3: a file with new managers and a new status | New managers asked for; new status goes to "Needs a check" |
| M13 | "Start over" part way | Back to Upload; nothing lost that she'd expect kept |
| M14 | Stepper: jump Upload, Check, Send, back and forth | Each screen keeps its state |
| M15 | The whole Monday job in Edge | Same as Chrome |

### R. Interrupted Mondays and the sending record

| ID | Scenario | Expect |
|---|---|---|
| R1 | Tick 1 of 3, close the browser, reopen the same day, drop the same file | Tick comes back |
| R2 | Same, but reopen the next day (clock +1 day) | Tick comes back, or a clear note that the date moved |
| R3 | A colleague's second export the same morning: same rows plus one change and one new row | Warns about lists already sent; no manager left out or sent twice without a warning |
| R4 | Change the "counted up to" date after ticking | Warns about lists already sent |
| R5 | Change the date before ticking, tick, then change it back | Record stays true |
| R6 | Two tabs: tick in tab A, then work in tab B | B doesn't overwrite A's ticks silently; reload shows the truth |
| R7 | A private window (fresh profile, closed after) | She is told the ticks won't be kept, or it works for the session |
| R8 | A browser that blocks saving | A plain warning; the job can still be finished |
| R9 | Browser storage full | A plain warning; nothing lost silently |
| R10 | The downloaded spreadsheet dropped back in by mistake | Refused or flagged clearly; no emails built from it as if it were an export |
| R11 | Untick by mistake, then tick again | Record shows the truth; the time of the real send isn't lost silently |
| R12 | Tick on the card, then look at the panel tick, and the other way round | Same tick |
| R13 | Close the tab with lists not yet sent | Leave-page warning; none when all are sent |
| R14 | Reload (F5) on the Send screen | State comes back, or she's told what to do |
| R15 | The same file renamed | Ticks come back |
| R16 | The same data re-saved by Excel as `.xlsx` | Ticks come back, or a clear "different file" warning |
| R17 | Ticks, then change a manager's email (To: Change) | Record and warning stay true |
| R18 | Ticks, then "Start over" and drop the same file | Ticks come back |
| R19 | "Mark as sent" without opening or copying the email | Allowed; record says ticked |
| R20 | Next week, last week's file dropped again by mistake | Old ticks shown as old, not as this week's |
| R21 | Rapid tick and untick many times, then reload | Final state is kept |

### O. The owner's question: which lists went out, and when?

After each case below, answer from the report and the spreadsheet alone, then check the answer against what really happened.

| ID | After |
|---|---|
| O1 | A clean run: all 3 sent |
| O2 | 1 of 3 sent |
| O3 | Unticked by mistake |
| O4 | A colleague's second export |
| O5 | The date changed after ticking |
| O6 | Two tabs |
| O7 | Saving blocked |
| O8 | A report downloaded before any sends, and one downloaded after |
| O9 | Times in the record are her local time, and the date is right near midnight |

### F. Real-life files

| ID | File | Expect |
|---|---|---|
| F1 | The sample saved by Excel as `.xlsx` | Same result as the CSV |
| F2 | Saved by Excel as `.xls` (97-2003) | Same result, or a plain refusal |
| F3 | Excel "CSV (Comma delimited)", Windows-1252, with accents | Accents read right, or a plain warning |
| F4 | Excel "Unicode Text" (UTF-16, tabs) | Read right, or a plain refusal |
| F5 | Semicolon-separated CSV (European Excel) | Read right, or a plain refusal |
| F6 | Tab-separated `.tsv` / `.txt` | Read right, or a plain refusal |
| F7 | UTF-8 with a byte-order mark | First column still found |
| F8 | CRLF, LF and CR-only line endings | Same result |
| F9 | Quoted fields: commas, line breaks, doubled quotes | Kept as one value each |
| F10 | Extra columns (Phone, Notes, Source) | Named as ignored; result unchanged |
| F11 | No Status column | Refused, in plain words |
| F12 | No name and no email column | Refused, in plain words |
| F13 | No Status Date column | Every row "Needs a check", or a plain warning |
| F14 | Renamed columns from the accepted list (Stage, Full Name, Manager, Last Status Change) | Read right |
| F15 | Columns in a different order | Same result |
| F16 | Headers with odd case, spaces, punctuation (`status_date`, ` STATUS DATE `) | Read right, as Advanced promises |
| F17 | Two columns with the same name | Flagged; not silently wrong |
| F18 | A title line above the header | Read right, or a plain message |
| F19 | Blank lines at the start, middle, end; rows of only commas | No candidate invented or lost; totals add up |
| F20 | Spaces around values (`Offer Sent `, ` Dana Wu`) | Treated as the same value |
| F21 | An unknown status (`Phone Screen`) | "Needs a check" |
| F22 | A status in other capitals (`offer sent`, `OFFER SENT`) | Recognised |
| F23 | Odd dates: 2026-02-30, 31/04/2026, "yesterday", "Nov 12", 2026/11/12, 12.11.2026, 12-Nov-26, an Excel serial number, `2026-11-12 14:30`, `2026-11-12T23:30:00Z`, 11/12/26 | Read right, or "Needs a check"; never a wrong day silently |
| F24 | A day-first file read as month first, and as day first | The choice is clear; impossible dates go to "Needs a check" |
| F25 | A status date after the counted-up-to date | Flagged, not counted as 0 or negative days silently |
| F26 | A very old date (1999) | Counted, and suggested for closing |
| F27 | Large files: 5,000, 20,000 and 100,000 rows | Finishes; time measured; page usable |
| F28 | Not an export: PDF renamed `.csv`, a picture, an empty file, a Word file, prose `.txt` | Plain refusal; no crash |
| F29 | A header with no data rows | Plain message |
| F30 | An Excel file whose first sheet is notes and the data is on sheet 2 | Read right, or a plain message naming the sheet used |
| F31 | Excel with real date cells, formulas, merged cells | Dates read right |
| F32 | Excel with a filter applied or hidden rows | Every row counted, or said |
| F33 | Two files chosen or dropped at once | Plain message or a clear choice |
| F34 | A file name with emoji, accents, a very long name | Shown right |
| F35 | A password-protected `.xlsx` | Plain refusal |

### P. Real-life people data

| ID | Data | Expect |
|---|---|---|
| P1 | Three exact copies of one row | One kept, two set aside, reported |
| P2 | One person, two records for the same job; both "keep" settings | The right one kept; both shown on Check |
| P3 | Same email with different names; same name with different emails | Matching follows the rule on screen |
| P4 | A person with three jobs, under three managers | Each manager gets their line; "also applied" right |
| P5 | No manager, and her own email missing | Nobody left out; she's told |
| P6 | Manager spelled differently (`Mike T`, `mike torres`, ` Mike Torres `) | Same person, or an alias she can set |
| P7 | Two managers with the same first name | Greeting and lists right; no list merged |
| P8 | An email address in the Hiring Manager column | Not mangled |
| P9 | Accents, apostrophes (O'Brien), emoji, right-to-left and Chinese names | Shown right everywhere: screen, email, draft, spreadsheet, report |
| P10 | A 300-character name, a 300-character job title | Layout holds |
| P11 | Text that looks like code: `<script>`, `<img onerror>`, `=HYPERLINK(...)`, `{manager_name}`, `?cc=` in an email | Shown as text only; never run; never fills a template; no extra recipient |
| P12 | A row with an email but no name; a name but no email; neither | Kept, or "Needs a check" |
| P13 | A manager email typed wrong on Check (`dana@`, `dana wu@x`) | Caught before sending |
| P14 | Two managers given the same email | Warned, or allowed knowingly |
| P15 | A manager with the same name as the office manager | Not merged with "You" |
| P16 | Same email with different capitals | Same person |

### S. Settings

| ID | Scenario | Expect |
|---|---|---|
| S1 | Your details: empty, very long, odd text | Saved; shown right; template still sane |
| S2 | Managers: add, aliases, delete, a bad email | Lists follow; bad email caught |
| S3 | Stage days: 0, -1, 1.5, 9999, blank, `e` | Refused or explained; never a broken count |
| S4 | Rename a stage; add and remove status names; one status in two stages | Clear rules; no row lost |
| S5 | Delete a stage that rows use; try deleting the score-rule stage | Those rows go to "Needs a check"; the score-rule stage is protected |
| S6 | Add a stage; reorder by arrows and by drag | "Further along" follows the new order |
| S7 | Weekends not counted | Counts match my business-day oracle |
| S8 | "Suggest closing" after N days | The right candidates under "consider closing these" |
| S9 | Email wording: every placeholder, unknown ones, empty subject | Filled right; nothing odd reaches the email |
| S10 | "Coming up" off; look-ahead 0 and 30; skip empty managers | Lists follow |
| S11 | Advanced: column names, date order, keep newer, also-applied off, score rule off, old-file days, no-manager per job | Each one does what it says |
| S12 | Unsaved changes, then leave (Back, stepper, close tab); Cancel in Advanced | Warned, or kept; never lost silently |
| S13 | "Go back to the standard settings" | Asked first; manager emails kept or warned |
| S14 | Backup: download; restore in a new browser; restore a broken, foreign or huge file | Restored right; bad files refused in plain words |
| S15 | Next week after a browser restart | Settings kept |
| S16 | Two tabs: change settings in both | No silent loss |
| S17 | Change settings after ticking sends | The record stays true |
| S18 | Number boxes with arrow keys and the mouse wheel | No surprise changes |

### E. The outputs

| ID | Scenario | Expect |
|---|---|---|
| E1 | "Copy email": what reaches the clipboard | Matches the preview |
| E2 | "Copy and open email": the `mailto:` link | Right To and subject; body pasted; no extra recipients |
| E3 | "Download draft" (`.eml`) | Opens as a draft; From, To, Subject and body right; accents right |
| E4 | Spreadsheet: every row, group, counts, sent record | Matches the screen; formula text not run |
| E5 | Report to print: totals, problems, the record; printed to PDF | Matches; prints cleanly |
| E6 | The "no manager" email to herself | Sensible greeting |
| E7 | A manager with only "Needs a check" rows | Gets an email that makes sense |
| E8 | A manager with 200 candidates | Copy and open still works |
| E9 | "Consider closing these" | Right rows |
| E10 | Every row read is accounted for: file, screen, emails, spreadsheet, report | Totals agree everywhere |

### D. Dates and time

| ID | Scenario | Expect |
|---|---|---|
| D1 | Today is Monday 21 Dec (faked clock) | Today shown right; no old-file warning for a fresh file |
| D2 | Time zones: Los Angeles, Auckland (+13), Kiritimati (+14), Pago Pago (-11) | Same day counts; today is the local day |
| D3 | Midnight while the page is open | Shown date and record times stay true |
| D4 | Month end and year end (dates in Dec 2026, counted to Jan 2027) | Right counts |
| D5 | Leap days: 29 Feb 2028 valid, 29 Feb 2027 impossible | Right counts / "Needs a check" |
| D6 | Daylight-saving change between the status date and the count date | No day lost or gained |
| D7 | Counted-up-to date earlier than the status dates | Flagged |
| D8 | Date box: cleared, invalid, year 0001, year 9999 | Refused in plain words |
| D9 | Weekdays-only counting across Christmas and New Year | Right counts |
| D10 | A UK-English browser | Dates read as the chosen order, not the browser's |

### U. How it feels to use

| ID | Scenario | Expect |
|---|---|---|
| U1 | Keyboard only: the whole Monday job | Possible; focus always visible |
| U2 | Phone-sized window (360 x 800): every screen | Usable; nothing cut off |
| U3 | Small laptop window (1024 x 600) | Sticky bars don't hide controls |
| U4 | Wording a non-technical person would misread | Noted |
| U5 | Steps she could skip by mistake; dead ends | Noted |
| U6 | Slow computer (CPU 6x slower) with a big file | Feedback while it works |
| U7 | Labels and names for screen readers | Controls have names |
| U8 | Edge for the main screens | Same as Chrome |

### T. Trust and safety

| ID | Scenario | Expect |
|---|---|---|
| T1 | Network log across every flow | No request ever leaves |
| T2 | Code-like text from the file shown on the page, email, report and spreadsheet | Never runs |
| T3 | Formula text in the spreadsheet output | Not run by Excel |
| T4 | Could a list go to the wrong person (aliases, reused emails, changed emails)? | No |
| T5 | Could a candidate go missing? Totals checked for every test file | Never |
| T6 | A settings backup containing code-like text | Never runs |
| T7 | What the page keeps in the browser about candidates | Noted (privacy) |

### C. The command line

| ID | Scenario | Expect |
|---|---|---|
| C1 | `--help`, no arguments, an unknown flag, a missing file, a folder | Plain messages; non-zero exit on error |
| C2 | The sample with `--as-of 2026-11-30` | Summary and files match the page |
| C3 | Bad `--as-of`: 2026-02-30, `monday`, empty | Refused |
| C4 | Bad `--date-order` | Refused |
| C5 | `--settings`: a page backup, broken JSON, a missing file | Used, or refused in plain words |
| C6 | `--out`: a new nested folder, an existing file, a path with spaces | Works, or a plain refusal |
| C7 | The odd files from section F | Same verdicts as the page |
| C8 | Running twice into the same folder | Overwrites, or says |
| C9 | The CLI's `.eml` against the page's draft | Same content |
| C10 | Exit codes | 0 on success, non-zero on errors |

That is 159 scenarios (M 15, R 21, O 9, F 35, P 16, S 18, E 10, D 10, U 8, T 7, C 10). Where one finds trouble, I add follow-ups with a letter suffix (R3a, R3b, …) and record them too.
