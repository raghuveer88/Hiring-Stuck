# Brief: QA test of the whole tool, round 2, with a fresh mind

You are a QA test engineer. You have never seen this tool, its plans or its code, and you should keep it that way: test it from the outside, the way its users meet it. Your job is to find what is broken, confusing or risky, and report it clearly. You do not fix anything.

## The product, as a user knows it

A small home-services company hires through Discovered, a hiring website. Once a week the office manager exports the candidate list from Discovered as a CSV or Excel file. She is not technical.

**Her Monday job:**
1. She opens `index.html` straight from her computer: double-click, no install, no internet needed.
2. She drops in the file. The page shows which candidates are stuck: waiting too long for the company's next step.
3. She checks the summary, then sends each hiring manager an email with their own list, from her own email app. The page never sends anything itself.

**Settings** let her change the hiring stages, how many days count as stuck, the managers' emails and more. What she changes is saved in the browser for next week. She can download a backup of it.

**Keeping track of what she sent:**
- After sending each email, she ticks "Mark as sent".
- Mondays get interrupted. If she closes the page and later drops the same file again, her ticks are meant to come back.
- If a colleague exports a second file that morning, or the "counted up to" date is changed, the page is meant to warn her about lists already sent, so no manager gets theirs twice or not at all.

**The record:** she can download a spreadsheet of every row and a report to print. Both are meant to tell the owner which lists went out, and when.

**The command line:** there is a version for technical users: `node bin/stuck.js --help`.

**Dates:** `samples/discovered-sample.csv` is a sample export from Discovered, exported on Mon 30 Nov 2026. Today is Sat 19 Dec 2026, by the computer's clock.

## What you may read and use

- **Allowed:**
  - this brief
  - anything the page, the command line, or the files it produces show you
  - `samples/discovered-sample.csv`, and any files you make yourself
  - the comments at the top of `qa/qa-browse.js`, so you can drive the browser
- **Not allowed:** anything else in the repository. That means:
  - no `DEFINITION.md`, `PLAN.md`, `README.md` or `WRITEUP.md`
  - nothing in `docs/`, `test/`, `fixtures/`, `src/` or `ui/`
  - no other file in `qa/`: those are an earlier tester's scripts and scenarios
  - no git history
- **`CLAUDE.md`** is loaded for you automatically. Treat it as the developers' rules, not as a spec.
- **The spec:** the page's own Settings screens describe its rules, and the page's own words describe what it does. Use those as the spec. Say so when a rule itself looks wrong for a real business.
- **The one exception:** the last part of the job (see "After your own testing") lets you read one file, once your own report is written.

## How to drive it

- **The driver:**

  `node qa/qa-browse.js steps.json --browser chrome|edge --port <port> --out <folder> [--profile <folder>] [--width 1280] [--height 900]`

  - It drives a real headless Chrome or Edge, with the page opened from disk.
  - Its steps are listed in the comments at the top of the file. Among them are a real mouse click, two tabs, a browser that blocks saving, and the leave-page dialog.
  - Downloads go to `<out>/downloads`.
  - `--profile` keeps the browser's saved data in that folder, so you can close and reopen the browser and come back "next week".
- **Ports:** use 9700 to 9799 only. Other sessions use other ports. Stop only the browsers you started.
- **Your own scripts:** if you need something the driver can't do, such as a different "today", a time zone, print preview, a slow machine or a crash, write your own script under `qa/round-2/`. You may copy `qa/qa-browse.js` there and add steps.
- **Excel:** if Microsoft Excel is installed, you may drive it from PowerShell to save files the way she would.
- **Where your files go:**
  - Write only under `qa/round-2/` and `docs/qa/round-2/`.
  - Keep scratch work in `out/qa-2/` (git ignores it).
  - Put in `docs/qa/round-2/` only the screenshots and test files your report cites.
- **No network:**
  - Don't send real email, and don't upload anything anywhere.
  - Downloads must stay in your own folders, never in the user's Downloads folder.
  - Use made-up names and addresses only.

## What to test

Test everything a real user could do and everything a real file could contain, thoroughly. Plan your own scenarios. The list below is only a start, so go beyond it. An earlier round ran about 90 scenarios; aim for more, and go deeper where you find trouble.

- **The Monday job**, from a first visit to the last email, as the office manager would do it. Do it more than once, on different weeks.
- **Interrupted Mondays and the sending record:**
  - close the page part way, and come back the same day and the next day
  - a colleague's second export of the same morning
  - the date changed before and after ticking
  - two tabs
  - a private window, and a browser that blocks saving
  - the downloaded spreadsheet dropped back in by mistake
  - unticking by mistake
- **The owner's question:** answer "which lists went out, and when?" from the report and the spreadsheet alone, after each of those cases. Then check that the answer is true.
- **Real-life files:**
  - Excel and CSV saved by different programs, and other encodings
  - extra, missing or renamed columns
  - odd dates, and dates written day first
  - blank lines, very large files, and files that aren't exports at all
- **Real-life people data:** duplicates, people with several jobs, missing managers or emails, accents, apostrophes, emoji, very long names, and text that looks like code.
- **Settings:**
  - every control, with extreme or nonsense values
  - mistakes and undoing them
  - backups, and restoring them
  - coming back next week
  - two tabs open at once
- **The outputs:** the emails (copy, open in an email app, the draft file), the spreadsheet and the printed report. Check that what they say matches the screen and the file. Every row read must be accounted for.
- **Dates and time:** a different "today", time zones, the edge of midnight, month and year ends, and leap days.
- **How it feels to use:**
  - wording a non-technical person would misread
  - steps she could skip by mistake, and dead ends
  - keyboard only, and a phone-sized or small window
  - both Chrome and Edge
- **Trust and safety:**
  - Could a candidate go missing, or a list go to the wrong person?
  - Could a file make the page do something it shouldn't?
  - Does any data leave the computer?
- **The command line:** wrong arguments, odd files, where it saves, and what it prints.

## What to hand in

`docs/qa/round-2/qa-report.md`, committed on this branch. In it:

1. **Summary:**
   - your overall verdict, in a few sentences
   - the number of issues by severity
   - the three things you'd fix first
2. **What you tested:** the scenarios you ran, as a table with the result of each (pass, fail, or partly).
3. **Issues, most severe first.** For each one:
   - an ID (R2-1, R2-2, …) and a one-line title
   - severity:
     - *blocker*: a wrong or lost result, or she can't finish
     - *major*: likely to mislead or cost real time
     - *minor*
     - *cosmetic*
   - kind: bug, usability, wording, accessibility, performance, or safety
   - steps to reproduce, exactly, with the file you used
   - what you expected, and what happened, quoting the words on screen
   - evidence: a screenshot or file under `docs/qa/round-2/`
   - how often it happens: always, sometimes, or once
4. **What worked well**, briefly.
5. **What you could not test**, and why.
6. **Regression check of round 1** (see below).

## After your own testing

Only once sections 1 to 5 of your report are written and committed:
1. Read `docs/qa/triage.md`. It lists an earlier round's issues and says how each was fixed.
2. Re-check every issue marked fixed, with your own steps.
3. In section 6, write one line per issue: still fixed, or back. An issue that is back also gets a full entry in section 3.

Don't change what you wrote in sections 1 to 5 because of what you read there. A later commit may only add to them.

## Before you say "done"

- Every issue has steps someone else can follow and get the same result.
- Say how long you spent and how many scenarios you ran.
- List anything in this brief you couldn't follow, and why.
- Commit your report and the files it cites on this branch. Don't push and don't merge: the main session reviews and merges.
