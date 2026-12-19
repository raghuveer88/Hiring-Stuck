# Stuck candidates: write-up

## What I built

A page the office manager opens straight from her computer. She drops in the Monday export (CSV or Excel), looks over one summary screen, and then sends each hiring manager a ready-made email listing their stuck candidates. There is nothing to install and no server, and the candidate data never leaves her machine. A command-line version runs the same engine. The tests use it, and so could an automatic run later.

I chose emails she sends herself over sending them automatically. Exports are messy, and someone should see the problems before a manager does. She can copy each email into whatever email app she uses, or download it as a draft for Outlook. A spreadsheet of every row, with what happened to it, is the record of the week.

## What "stuck" means

I wrote this down before any code, in `DEFINITION.md`. The export only has each candidate's current status and the date it last changed. There is no record of calls. So "nobody acted" has to mean "the status hasn't moved".

A candidate is stuck when they are still open and their status has sat longer than its limit. The limit is 2 days for "finished the assessment" and "invited but never booked", because the customer named those two. Everything else gets 7 days, the customer's own "more than a week". In the email, stuck candidates are grouped under what the manager should do next. Under each heading is a line saying why, such as "Why: Finished the assessment, nobody has followed up". Each candidate shows how many days they have waited. Managers also get a "Coming up this week" section, so they can act before anyone gets stuck.

On the sample, counted up to 30 Nov 2026, that gives 23 stuck, 11 coming up, 5 to check, 1 fine for now, 4 closed and 3 set aside as duplicates. That adds up to 47, every row in the file.

## Messy files

The rule I cared about most was never losing a row. Every row ends up in exactly one group, or is set aside with a reason. If the totals don't add up, sending is locked.

- Columns are found by name, so their order doesn't matter. Extra columns are ignored and listed.
- Candidates with no hiring manager come to her, with a note naming the job.
- Missing or unreadable dates go under "Needs a check" on the manager's list. They are never dropped.
- Dates: she tells the tool once whether her file writes the month or the day first. If the file clearly disagrees, it asks. It never guesses.
- People are matched by email. Exact copies are merged. For two records for the same job, the one further along is kept, unless it is closed and the other is newer and still open (someone applying again).
- An empty file, or one with only column names, stops with a plain message. 200,000 rows take about 4 seconds in the browser.

## How I checked it

There are 765 automated tests (`node --test`). They include the sample's hand-checked answer and a folder of messy files, each with its expected result.

Twice, I gave a fresh agent no context and had it use the tool as a first-time office manager, and I fixed whatever tripped it up. Then a separate QA session tested it as someone who had never seen the project. It ran 93 scenarios in real Chrome and Edge and found 31 issues, 6 of them major. 30 are fixed, each with its commit and proof in `docs/qa/triage.md`.

The major ones were real. Someone who applied again after being rejected was hidden from every list. A page left open over the weekend counted the days only up to Friday.

After the review feedback on the sending record, a second QA session ran 175 scenarios. The counting held up everywhere. The blocker it found was in the record itself: the report showed today's list, not the list that went out. Now a tick keeps what the email held. All 21 issues are fixed, in `docs/qa/round-2/triage.md`.

## How I worked with the agents

Plan first, then code. Claude Code proposed a plan, I approved it, and it went into `PLAN.md` along with how the pieces connect. The build then ran in parallel: separate Claude Code sessions, each in its own git worktree, each owning its own files (reading files, the rules, the output, the screens, and the messy files with the command line). A main session reviewed and merged their work. The revision round worked the same way, with three sessions on the three screens.

The agent got things wrong, and the logs show where I pushed back. The clearest case was dates. It wanted to work out by itself whether a file writes the day or the month first. I asked how it could tell what 03/04/2026 means, and the honest answer was that it can't. So the guess became a choice on the upload screen, plus a warning when the file clearly disagrees. Other things I caught:

- a commit that went in with a failing test;
- files growing past the size limit;
- at the very end, QA evidence logs that `.gitignore` had quietly kept out of the repository.

## Known gaps

- In a private browser window, saved settings are gone when the window closes. The page explains this, but it can't detect a private window.
- Nothing is sent automatically. That is on purpose for now, but it does mean she still spends a few minutes each Monday opening and sending the emails.
- "Mark as sent" records what she ticks, not what her email app sent. After review feedback (revision 2), the ticks are kept per file and date, and the report and spreadsheet say which lists went out and when. I had first filed that as a known limit, which was the wrong call: Mondays get interrupted.

## What I'd build next, and what can be reused

If this were a real customer, the first thing I'd get rid of is the export. Reading straight from Discovered removes the Monday step completely, and gives real dates instead of whatever Excel did to them.

Second, I'd close the loop. Compare this week's file with last week's, and tell her who is still stuck after their manager was emailed. That is the list the owner actually cares about.

Third, a scheduled Monday run that prepares the emails and waits for her to approve them, so she doesn't have to start it.

For the other 200 customers, most of this is already generic. The engine knows nothing about this company. Everything specific lives in one settings file: status names, which stage each one belongs to, the day limits, column names, email wording and manager addresses. Setting up a new customer is mostly mapping their Discovered statuses to stages, and that mapping could be pre-filled from their status setup in Discovered.

Some parts would work for any job built on an export, not just stuck candidates:

- the messy-file reader: CSV and Excel, columns by name, dates and duplicates;
- the check that every row is accounted for;
- the way it was tested: a hand-checked answer for a sample file, a folder of messy files with expected results, and a fresh-eyes QA pass before handing it over.
