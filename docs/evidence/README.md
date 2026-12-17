# Evidence: how the work was checked

Everything here was produced by running the tool, not written from memory. Start with the first two rows for a quick look.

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
