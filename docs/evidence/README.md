# Evidence: how the work was checked

Everything here was produced by running the tool, not written from memory. The quick look below covers what the brief asks for: test output, and the tool running on normal and messy input. The rest of the page lists the deeper checks.

## Quick look

### Test output

`node --test` at the final commit: **765 tests, 765 pass, 0 fail**, in about 8 seconds. The full run, every test by name, is in [`test-output.txt`](test-output.txt). The last lines:

```
# tests 765
# pass 765
# fail 0
# cancelled 0
# skipped 0
# todo 0
```

### Normal input: the sample export, in the browser

All screenshots were taken in Chrome with `index.html` opened straight from disk, counted up to 30 Nov 2026, the day the sample was exported. More are in [`browser/final/`](browser/final/), described in [`browser/README.md`](browser/README.md).

| Check: all 47 rows accounted for | Send: Dana's email, with a "Why:" under each action |
| --- | --- |
| <img src="browser/final/03-check-sample.png" width="420" alt="Check screen for the sample: 23 stuck, 11 coming up, 5 need a check, 1 fine for now, 4 closed, 3 duplicates"> | <img src="browser/final/04-send-dana.png" width="420" alt="Send screen with Dana Wu's email"> |

### Messy input, in the browser

| Tricky duplicates: what was kept and why | Dates written both ways: the tool doesn't guess |
| --- | --- |
| <img src="browser/final/06-messy-duplicates.png" width="420" alt="Check screen for a file of duplicates, with a card for each"> | <img src="browser/final/07a-messy-mixed-date-orders.png" width="420" alt="Check screen for a file with mixed date orders"> |
| **A day-first file: Check asks first** | **After "Read the dates day first": the sample's answer** |
| <img src="browser/final/07b-messy-day-first-question.png" width="420" alt="Check asks: Read the dates day first?"> | <img src="browser/final/07c-messy-day-first-switched.png" width="420" alt="Check after switching to day first: 23, 11, 5, 1, 4, 3"> |
| **No Status column: stops, says what to do** | **An empty file: nothing checked or sent** |
| <img src="browser/final/08-messy-no-status-column.png" width="420" alt="Message: the file has no Status column"> | <img src="browser/final/09-messy-empty-file.png" width="420" alt="Message: the file is empty"> |
| **100,000 rows: all accounted for** | **Phone-sized window** |
| <img src="browser/final/10-big-100000-rows.png" width="420" alt="Check screen for 100,000 rows"> | <img src="browser/final/11-phone-check.png" width="200" alt="Check screen on a phone-sized window"> |

### Normal and messy input, on the command line

The same engine, run with `node bin/stuck.js <file> --as-of 2026-11-30`. Each file in [`cli/`](cli/) holds the command, everything it printed, and its exit code.

| Input | What it shows | Output |
| --- | --- | --- |
| The sample (CSV) | 23 / 11 / 5 / 1 / 4 / 3, all 47 rows accounted for, one list per manager | [01](cli/01-normal-sample.txt) |
| The sample saved as Excel | The same answer from an .xlsx | [02](cli/02-normal-sample-excel.txt) |
| Two records for one job | One kept for each candidate, with why ("the record further along") | [03](cli/03-messy-duplicates-and-conflicts.txt) |
| Exact copies | Each counted once, named by row | [04](cli/04-messy-exact-copies.txt) |
| One person on two jobs | Every application kept, marked "also applied" | [05](cli/05-messy-two-jobs.txt) |
| No hiring manager | Those candidates go on her own list | [06](cli/06-messy-no-hiring-manager.txt) |
| No status date | Under "Needs a check", with the rows named | [07](cli/07-messy-no-status-date.txt) |
| Dates in many formats | All read, nothing flagged | [08](cli/08-messy-mixed-date-formats.txt) |
| A day-first file, read month first | It says the file seems to be day first, and how to switch | [09](cli/09-messy-day-first-file.txt) |
| The same file with `--date-order day-first` | The sample's answer again | [10](cli/10-messy-day-first-file-switched.txt) |
| Columns in another order, plus an extra one | Found by name; the extra column is named and ignored | [11](cli/11-messy-columns-reordered-extra.txt) |
| A status the tool doesn't know | Under "Needs a check" until she picks its stage | [12](cli/12-messy-unknown-status.txt) |
| No Status column | Stops with a plain message, exit code 1 | [13](cli/13-messy-no-status-column.txt) |
| An empty file | "The file is empty", exit code 1 | [14](cli/14-messy-empty-file.txt) |
| Column names only | "The file has column names but no candidates", exit code 1 | [15](cli/15-messy-columns-only.txt) |
| 10,000 rows (`node tools/make-big-file.js --rows 10000 --out out/big-10000.csv`) | All rows accounted for, long row lists cut short | [16](cli/16-big-10000-rows.txt) |

## Everything that was checked

| What | Where | What it shows |
| --- | --- | --- |
| Screenshots of the finished tool | [`browser/final/`](browser/final/), described in [`browser/README.md`](browser/README.md) | The normal Monday run on the sample (23 stuck, 11 coming up, 5 need a check, 1 fine for now, 4 closed, 3 duplicates: all 47 rows), the email, Settings and phone width. Messy files: duplicates, mixed date orders, a day-first file and its question, no Status column, an empty file and 100,000 rows. |
| The full test run | [`test-output.txt`](test-output.txt) | `node --test`: every test, all passing. It includes the sample's hand-checked answer (`test/expected/sample-2026-11-30.json`, written by hand and never generated from the code), every file in `fixtures/messy/` with its expected result, and 100,000 rows in under 10 seconds. |
| Fresh-copy README test | [`fresh-copy-readme-test.md`](fresh-copy-readme-test.md) | A fresh agent followed only the README on a clean clone, in 2 minutes 42 seconds. Every step gave what it promises. What it found, and what was done about each finding. |
| First-time-user tests | [`first-time-user-test.md`](first-time-user-test.md), [round 1](first-time-user-round-1.md), [round 2](first-time-user-round-2.md) | Fresh agents that had seen none of the project did the Monday job as the office manager. They wrote down every moment they hesitated, and each problem was fixed before the next round. |
| Wording review | [`wording-review.md`](wording-review.md) | Every sentence on every screen, before and after, with the reason for each change. |
| QA test | [`../qa/qa-report.md`](../qa/qa-report.md) | A separate session acting as a QA engineer new to the project: 93 scenarios in real Chrome and Edge, and the command line. It found 31 issues. Its raw evidence is in [`../qa/evidence/`](../qa/evidence/). |
| What was done about each QA issue | [`../qa/triage.md`](../qa/triage.md) | 30 fixed and 1 known limit, each with its commit and proof. The tester's scenarios run again on the fixed build are in [`../qa/after/`](../qa/after/). |
| The email says why | [`browser/email-why/`](browser/email-why/) | Each manager's email gives the reason under each next action. |
| The sending record (revision 2) | [`../revision-2-feedback.md`](../revision-2-feedback.md), [`browser/sending-record/`](browser/sending-record/), [`sending-record-test.md`](sending-record-test.md) | After review feedback, the "Mark as sent" ticks are kept for each file and date and survive a reload or a restart, and the report and spreadsheet say which lists went out and when. Shown in Chrome and Edge: an interrupted Monday, a browser restart, a second export, the same file on the next day, blocked storage and two tabs. A fresh agent then did an interrupted Monday as the office manager. It found one blocker, which is fixed, and what was done about each finding is listed. [`sending-record-messages.txt`](sending-record-messages.txt) prints every message about lists already sent, for every combination, from `qa/sending-matrix.js`. |
| QA test, round 2 | [`../qa/round-2/qa-report.md`](../qa/round-2/qa-report.md) | A second QA session, new to the project, tested the build with the sending record: 175 scenarios in Chrome and Edge, and the command line. The counting was right in every file and no row was lost. It found 21 issues, most in what the tool remembers and saves: 1 blocker, 3 major, 13 minor and 4 cosmetic. Its raw evidence is in [`../qa/round-2/evidence/`](../qa/round-2/evidence/). |
| What was done about each round 2 issue | [`../qa/round-2/triage.md`](../qa/round-2/triage.md) | All 21 fixed, each with its commit and proof. The tester's scenarios run again on the fixed build, in Chrome and Edge, are in [`../qa/round-2/after/`](../qa/round-2/after/). |

## The brief's messy cases, and where each one is tested

| The brief says the tool must cope with | Test files | What happens |
| --- | --- | --- |
| No hiring manager | `fixtures/messy/no-hiring-manager.csv`, `qa/files/managers-variants.csv` | Those candidates go on her own list, with a note naming the job. "N/A", "-" and "Unassigned" count as no manager. |
| No status date | `fixtures/messy/no-status-date.csv` | "Needs a check" on the manager's list, with a note naming the rows. |
| Dates in more than one format | `fixtures/messy/mixed-date-formats.csv`, `bad-dates.csv`, `day-first-order.csv`, `sample-day-first.csv`, `qa/files/dates-odd.csv` | Every common format is read. A date that can't be read, or only fits the other day/month order, goes to "Needs a check". When a file is plainly day first, Check asks before reading it that way. |
| Duplicates, and one person on two jobs | `fixtures/messy/exact-copies.csv`, `conflicts.csv`, `two-jobs.csv`, `same-email-different-names.csv`, `no-email.csv`, `qa/files/people-dupes.csv`, `qa/files/reapplied.csv` | Exact copies are counted once. Of two records for one job, the right one is kept and the other set aside with a reason. Every job someone applied for is kept, with "also applied". |
| Columns in another order, or a column the tool has never seen | `fixtures/messy/columns-reordered-extra.csv`, `column-spellings.csv`, `qa/files/cols-*.csv` | Columns are found by name. Unknown columns are listed. A missing Status or Status Date column stops the run with a plain message. |
| An empty file | `fixtures/messy/empty.csv`, `headers-only.csv`, `whitespace-only.csv`, `qa/files/xl-empty.xlsx` | It stops with "The file is empty" or "The file has column names but no candidates". Nothing is checked or sent. |
| A very large file (10,000+ rows) | `test/perf.test.js` (100,000 rows), `tools/make-big-file.js` | 100,000 rows give results in about 1.5 seconds in the browser; 200,000 rows in about 4. The command line runs 200,000 rows too ([`../qa/after/cli-big-200k.txt`](../qa/after/cli-big-200k.txt)). |

Every file in `fixtures/messy/` has its expected result in `fixtures/messy/expected.json`, worked out by hand, and `test/e2e.test.js` checks all of them, including that the totals always add up to the rows read. The one exception is `sample-day-first.csv`: `test/sample-day-first.test.js` checks it against the sample's hand-checked answer, record by record.
