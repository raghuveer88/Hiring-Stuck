# Definition of done: checked

`DEFINITION.md` was written before any code. This page goes through its "Done means" checklist one point at a time, against the finished tool, and says where the proof is.

## "Done means"

> The office manager opens the tool, drops in the export, checks a short summary, and sends each hiring manager a ready-made email listing their stuck candidates, why each is stuck, how many days they have waited, and what to do next.

**Met.** The emails group stuck candidates under their next action. Under each heading is a "Why:" line with the reason, and each candidate shows the days waited ([`evidence/browser/final/04-send-dana.png`](evidence/browser/final/04-send-dana.png)). The reason was added late, on the owner's request. Until then the email showed only the next action, which was a known gap against this sentence.

> No row in the file is ever lost: every row ends up on a list, in a count, or in a problem report with its row number.

**Met.** See the second checklist point below.

> Every messy case in the brief is handled without crashing and explained in plain words.

**Met.** The table in [`evidence/README.md`](evidence/README.md) lists each messy case in the brief, its test files and what happens. The QA session ran 93 scenarios and found no crash (no blockers, [`qa/qa-report.md`](qa/qa-report.md)).

## The checklist

| Point | Status | Proof |
| --- | --- | --- |
| The office manager needs no terminal: she opens a page, drops a file, checks, and sends. | Met | `index.html` opens straight from disk, with no server, install or network ([`evidence/browser/final/`](evidence/browser/final/)). Fresh agents did the Monday job as first-time users, twice ([`evidence/first-time-user-test.md`](evidence/first-time-user-test.md)). |
| Every row is accounted for, and sending is locked if the totals do not add up. | Met | `test/e2e.test.js` checks every messy file balances. `test/engine.test.js` ("if a step ever lost a row…") proves a lost row is caught. `test/ui-check.test.js` and `test/ui-send.test.js` show sending locked. Every Check screen says "All N rows accounted for". |
| Every messy case has a test file, and none of them crashes the tool. | Met | 37 files in `fixtures/messy/`, each with a hand-worked answer in `expected.json`, and 63 more in `qa/files/` from the QA session. |
| The sample file, counted up to Mon 30 Nov 2026, gives the hand-checked answer. | Met | `test/sample.test.js` checks every record against `test/expected/sample-2026-11-30.json`: 23 stuck, 11 coming up, 5 need a check, 1 fine, 4 closed, 3 set aside. The same answer comes from the sample written day first and read day first (`test/sample-day-first.test.js`). |
| A 100,000-row file finishes in under 10 seconds. | Met | `test/perf.test.js`. In Chrome it takes about 1.5 seconds; 200,000 rows take about 4. |
| A fresh copy runs from the README in under 10 minutes, timed. | Met | A fresh agent that knew nothing about the project followed only the README on a clean clone. It took 2 minutes 42 seconds from starting to read to the last step, and every step gave what the README promises. It found three gaps, all now fixed in the README: the missing "Use this date" press, `--as-of` for the messy files, and the command for an Excel file. It also found three small things in the tool, fixed too: an example.com address that Setup saved but Check called "not set", counts like "28110" without commas, and a stack trace when the command line's output is piped into `head`. |
| The README makes sense to someone who is not technical. | Partly checked | The same agent read the office manager's part as a non-technical reader. It found every button and label the README names, with the same words, and its wording notes were applied. No real office manager has read it yet. |

## What is not done

- **Nothing is sent automatically.** That is on purpose: decision 15 keeps a person between messy data and a manager's inbox.
- **In a private browser window, saved settings are gone when it closes**, and the page can't detect a private window (QA-31d in [`qa/triage.md`](qa/triage.md)).
- **Tested in Chrome and Edge on Windows only.**
