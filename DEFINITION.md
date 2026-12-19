# Definition of done: stuck candidates tool

Written before any code. Every decision below has a reason, and the questions at the end are the ones I would have asked the customer.

## The problem

Every Monday the office manager exports applicants from Discovered and spends about two hours working out which candidates are stuck, then emails each hiring manager their list. The real cost is not her time: it is candidates going cold while nobody acts on them. The tool should take her routine from two hours to about ten minutes, and give each manager a short list they can act on straight away.

## Done means

The office manager opens the tool, drops in the export, checks a short summary, and sends each hiring manager a ready-made email listing their stuck candidates, why each is stuck, how many days they have waited, and what to do next. No row in the file is ever lost: every row ends up on a list, in a count, or in a problem report with its row number. Every messy case in the brief is handled without crashing and explained in plain words. A new person can set it up from the README in under ten minutes.

Checklist:

- [ ] The office manager needs no terminal: she opens a page, drops a file, checks, and sends.
- [ ] Every row is accounted for, and sending is locked if the totals do not add up.
- [ ] Every messy case has a test file, and none of them crashes the tool.
- [ ] The sample file, counted up to Mon 30 Nov 2026, gives the hand-checked answer (see PLAN.md, Tests).
- [ ] A 100,000-row file finishes in under 10 seconds.
- [ ] A fresh copy runs from the README in under 10 minutes, timed.
- [ ] The README makes sense to someone who is not technical.

## What "stuck" means

A candidate is stuck when all three of these are true:

1. They are still in progress: not hired and not rejected.
2. Their status is one the tool knows.
3. The time since their status last changed is **more than** that status's limit, counting up to the chosen date.

The export only shows each candidate's current status and the date it last changed. It records no calls or emails. So "nobody acted" means "the status has not changed", and the clock restarts at every status change.

| Stage | Status in the sample | Whose turn | Stuck when over | Reason shown | Next action |
| --- | --- | --- | --- | --- | --- |
| New application | New candidate | Company | 7 days | Nobody has reviewed this application | Review: send the assessment or reject |
| Assessment sent | Send Assessment | Candidate | 7 days | Assessment not done after a week | Check it was sent, then nudge the candidate |
| Assessment done | Assessment Completed | Company | 2 days | Finished the assessment, nobody has followed up | Call to set up an interview |
| Interview invited | Interview Requested | Candidate | 2 days | Invited to interview but has not booked | Call or text, and resend the booking link |
| Interview booked | Interview Scheduled | Company, after the interview | 7 days | Interview has probably happened, but no result is recorded | Record the result: offer or reject |
| Offer out | Offer Sent | Candidate | 7 days | No answer to the offer | Follow up on the offer |
| On hold | None in the sample | Nobody, on purpose | 30 days | On hold for over a month | Check whether it is still on hold |
| Hired | Hired | Closed | Never | | |
| Rejected or withdrawn | Rejected | Closed | Never | | |

Every candidate lands in exactly one group:

| Group | Rule | Where it appears |
| --- | --- | --- |
| Stuck | Over the limit | Manager's email, "Act now" |
| Coming up | Not stuck yet, but becomes stuck within the next 7 days | Manager's email, "Coming up this week" |
| Fine for now | Becomes stuck later than 7 days from now | Counted on the Check screen |
| Needs a check | The tool cannot judge it (see decision 8) | Manager's email, "Needs a check" |
| Closed | Hired or rejected | Counted on the Check screen |

Exact copies and the record not kept from two records for the same job are set aside and reported. They are counted, never dropped.

## Decisions

1. **Two short limits, the rest a week.** The customer named "finished the assessment but nobody called" and "invited but never booked" separately from "more than a week", so those two are urgent sooner: more than 2 days. Every other open status is more than 7 days, the customer's own words. On hold gets 30 days so nobody can sit there forever unseen.
2. **The clock is time since the last status change.** The export has no record of calls, so a status that has not moved is the only sign that nobody acted. A useful side effect: managers who called but did not update the status will see the candidate listed, which nudges them to keep Discovered up to date.
3. **"Send Assessment" means the assessment has been sent and the company is waiting for the candidate.** In Discovered, entering a status can send an email automatically, so this status is most likely the step that sends it. Rows in this status that already have a score contradict this reading (5 of the 8 in the sample). They are treated as "Assessment done", flagged "status not updated", and counted from their status date.
4. **The date counted up to is today by default.** In real use she exports and runs the tool on the same day. A "Change date" link lets her pick another date for an old file. If the newest date in the file is more than 3 days before the chosen date, a note says so. The date used is printed on every screen, email, report and spreadsheet. Tests always pass a fixed date, so their results never change.
5. **Calendar days, weekends included.** It is simpler, and it matches "more than a week". Working days is a setting for customers who want it.
6. **A "Coming up this week" section.** Candidates who will become stuck within the next 7 days appear in a lighter section of the email, with the date each becomes stuck. Managers can act before anyone gets stuck.
7. **Very old applications get their own section.** Candidates who have waited more than 45 days since the status last changed go in "Waiting more than 45 days: consider closing these", at the end of the email, so they do not bury the urgent ones. The 45 days is a setting, shown under Hiring stages.
8. **"Needs a check" when the tool cannot judge.** This covers a status the settings do not know, no status, a missing or unreadable date, a date after the chosen date, a date that only makes sense the other way round from the date order she chose (decision 12), and a row with neither a name nor an email. "Needs a check" is always in the emails, so these candidates always reach someone. An unknown status is also shown first on the Check screen, where she picks its stage once and it is remembered. These rows are never dropped.
9. **No hiring manager goes to the office manager.** Those candidates go on a "No manager" list addressed to her, with a note naming the jobs that have no manager. In the sample that is the Electrician job.
10. **A manager the settings do not know still gets a list.** It is flagged "no email address yet", and the Check screen asks for the address.
11. **People are matched by email address.**
    - Exact copies of a row are merged and reported.
    - Two records for the same person and job: the one further along the hiring stages wins (if equal, the newer status date). A second record at an earlier stage is most often the candidate applying again, while the record further along shows how far the hiring got. Both are shown so she can check them.
    - One exception: when the record further along is closed (Hired or Rejected) and the open record is newer, the open record wins. That candidate applied again after the old application closed, and is waiting now. Keeping the closed record would leave them off every list.
    - When the tool cannot choose, because a record has no usable status date or a status the tool does not know, both records are kept and both are on the lists. A card on the Check screen names them, so she can check them in Discovered.
    - With no email, rows are merged only when they are exact copies. Two different people can share a name and apply for the same job, so name and job alone never merge two records: both are kept, flagged, and named on the same card.
    - The same person on different jobs: every application is kept, with "also applied for".
    - The same email with different names: treated as different people, because a family can share an address. They are flagged so she can check them.
12. **She says how her file writes dates.** The Upload screen asks "Dates in my file are written: Month first (11/25/2026) or Day first (25/11/2026)". Month first is the default, because this is a US company: 11/12/2026 is 12 November. Her choice is remembered, and is the same setting as Date order under Advanced. Dates with dots or dashes (12.11.2026) follow the same choice. Dates like 2026-11-12, 12 Nov 2026 and Thu 12 Nov 2026 are always clear.
    - A date that only makes sense the other way round goes to "Needs a check".
    - When the file plainly uses the other order (some dates can only be read that way, and none can only be read her way), the Check screen asks at the top: "This file seems to write dates day first, for example 25/11/2026. Read the dates day first?", with one button.
    - The tool never switches by itself. In a file where every date could be read either way, nothing in the file can tell the two orders apart, so the choice is hers.
    - When some dates can only be read day first and others only month first, as happens when Excel saves a file again and rewrites only the dates it understood, neither order is right. The Check screen says "This file writes dates two ways", with an example of each, and asks her to export again from Discovered. There is no switch button (QA round 2).
    - When every date could be read either way and the file looks old, the old-file warning also says what the newest date would be read the other way, if that is newer and puts no date after the chosen date. It comes with the same one-click switch, and nothing switches until she presses it (QA round 2).
13. **Columns are found by name, not by position.** Each field accepts several column names from the settings, ignoring capitals, spaces and punctuation. Unknown columns are ignored and listed. The tool stops only when the file cannot answer the question at all: not a CSV or Excel file, empty, no candidates, no Status column, no Status Date column, or neither a name nor an email column. When the column names are a few rows down under a title line, the message says so and what to do. Empty lines above the column names are not a title line: they are skipped and counted as blank lines, and row numbers stay as in the file. When the first sheet of a workbook has no column names and exactly one other sheet has them, that sheet is read, and Things to know says which. With two or more such sheets, the tool can't tell which is this week's export, so it stops and names them (QA round 2).
14. **Every row is counted.** Rows read must equal the groups plus the set-aside rows plus skipped blank lines. If they do not, sending is locked. This should never happen; it is a safety net.
15. **She sends the emails herself.** Each manager gets an email she can copy and open in her own email app, or download as a draft file. A spreadsheet of every row, with what happened to it, doubles as the record of the run. A printable report lists the totals and every problem found. Nothing is sent automatically, because the data can have problems a person should see first. Send remembers which lists she marked as sent, and when, for each file and date, so an interrupted Monday picks up where it stopped; a new file for the same date warns about lists already sent; the report and the spreadsheet show which lists went out and when (revision 2). A tick keeps what went out: the address, the counts, and a short code per candidate made from the email, name and job, never the names themselves. So the record says what that email held even after a later file or a settings change, and the Send screen, the report and the spreadsheet say when a list has changed since it was sent. Taking a tick off asks first (QA round 2).
16. **A browser page that opens from the computer.** Nothing to install, and the candidate data never leaves her computer. The same engine also runs from a command, for the tests, for reviewers, and for automatic runs later.
17. **Settings, not code.** Status names, stages, limits, wording, column names and manager emails live in one settings file with documented defaults. The office manager changes the simple ones on a Settings screen; the setup person changes the rest under Advanced. No setting can make a candidate disappear.

## Out of scope for version one

- Sending emails automatically.
- Reading straight from Discovered instead of an export.
- Changing statuses in Discovered.
- Any server, login or database.
- AI inside the tool: the same file must always give the same answer.

## Questions I would ask the customer

The first three were asked early, during the exercise. The answer was that the customer's message does not decide them, so deciding is part of the work; each one went ahead with the stated assumption.

| Question | Assumption used |
| --- | --- |
| What does "Send Assessment" mean in your setup? | Sent, waiting for the candidate (decision 3) |
| What date should "days stuck" count up to? | Today, with a way to change it (decision 4) |
| Who should handle candidates with no hiring manager? | The office manager (decision 9) |
| Does the Monday export include everyone still in progress, or only people who applied last week? | Everyone still in progress; the sample covers three weeks |
| Does "Status Date" mean the day they moved into their current status? | Yes |
| How quickly should someone who finished the assessment get a call? | Within 2 days |
| Are there statuses that mean "waiting on purpose", such as a background check or a start date? | None in the sample; an "On hold" stage exists for them |
| What are the managers' email addresses, and do you want to review each email before it goes? | Entered once in Settings; she reviews every email |
| Which email app do you use? | Unknown: "copy and open" works with any app, and the draft file suits desktop Outlook |
