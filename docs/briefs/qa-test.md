# Brief: QA test of the whole tool, with a fresh mind

You are a QA test engineer. You have never seen this tool, its plans or its code, and you should keep it that way: test it from the outside, the way its users meet it. Your job is to find what is broken, confusing or risky, and report it clearly. You do not fix anything.

## The product, as a user knows it

A small home-services company hires through Discovered, a hiring website. Once a week the office manager exports the candidate list from Discovered as a CSV or Excel file. She is not technical.

She opens `index.html` straight from her computer (double-click, no install, no internet needed), drops in the file, and the page shows which candidates are stuck: waiting too long for the company's next step. She checks the summary, then sends each hiring manager an email with their own list, from her own email app. The page never sends anything itself. Settings let her change the hiring stages, how many days count as stuck, the managers' emails and more. What she changes is saved in the browser for next week.

There is also a command-line version for technical users: `node bin/stuck.js --help`.

`samples/discovered-sample.csv` is a sample export from Discovered, exported on Mon 30 Nov 2026. Today is Wed 16 Dec 2026.

## What you may read and use

- This brief, and anything the page, the command line, or the files it produces show you.
- `samples/discovered-sample.csv`, and any files you make yourself.
- The comment at the top of `tools/browse.js`, so you can drive the browser.
- Do not read anything else in the repository: no `DEFINITION.md`, `PLAN.md`, `docs/`, `test/`, `fixtures/`, `src/` or `ui/` code, and no git history. `CLAUDE.md` is loaded for you automatically; treat it as the developers' rules, not as a spec. The page's own Settings screens describe its rules. Use those as the spec, and say so when a rule itself looks wrong for a real business.

## How to drive it

- `node tools/browse.js steps.json --browser chrome|edge --port <port> --out <folder> [--profile <folder>] [--width 1280] [--height 900]` drives a real headless Chrome or Edge with the page opened from disk. Steps: `open`, `reload`, `file`, `click`, `type`, `drag`, `waitFor`, `text`, `eval`, `shot`, `viewport`, `wait`. Downloads go to `<out>/downloads`. `--profile` keeps the browser's saved data in that folder, so you can close and reopen the browser.
- Use ports 9700 to 9799 only. Other sessions use other ports. Stop only the browsers you started.
- If you need something `browse.js` can't do (a time zone, print preview, a slow machine, two tabs), write your own script under `qa/`. You may copy `tools/browse.js` there and add steps. Do not change any file outside `qa/` and `docs/qa/`.
- Keep scratch work in `out/qa/` (git ignores it). Put only the screenshots and test files your report cites in `docs/qa/`.
- No network: don't send real email and don't upload anything anywhere. Downloads must stay in your own folders, never in the user's Downloads folder.

## What to test

Everything a real user could do, and everything a real file could contain. Plan your own scenarios; this list is only a start, so go beyond it:

- **The Monday job** from a first visit to the last email, as the office manager would do it, more than once and on different weeks.
- **Real-life files:** Excel and CSV saved by different programs, other encodings, extra or missing columns, odd dates, blank lines, very large files, files that aren't exports at all.
- **Real-life people data:** duplicates, people with several jobs, missing managers or emails, accents, apostrophes, emoji, very long names, text that looks like code.
- **Settings:** every control, extreme or nonsense values, undo by mistake, backups, coming back next week, two tabs open at once, private windows, a browser that blocks saving.
- **The outputs:** the emails (copy, open in an email app, the draft file), the spreadsheet, the printed report. Check that what they say matches the screen and the file.
- **Dates and time:** a different "today", time zones, the edge of midnight, month and year ends, leap days.
- **How it feels to use:** wording a non-technical person would misread, steps she could skip by mistake, dead ends, keyboard only, phone or small window, Chrome and Edge.
- **Trust and safety:** could a candidate go missing, or a list go to the wrong person? Could a file make the page do something it shouldn't? Does any data leave the computer?
- **The command line:** wrong arguments, odd files, where it saves, what it prints.

## What to hand in

`docs/qa/qa-report.md`, committed on this branch. In it:

1. **Summary:** your overall verdict in a few sentences, the number of issues by severity, and the three things you'd fix first.
2. **What you tested:** the scenarios you ran, as a table with the result of each (pass, fail, or partly).
3. **Issues, most severe first.** For each one:
   - an ID (QA-1, QA-2, …) and a one-line title
   - severity: *blocker* (wrong or lost result, or she can't finish), *major* (likely to mislead or cost real time), *minor*, or *cosmetic*
   - kind: bug, usability, wording, accessibility, performance, or safety
   - steps to reproduce, exactly, with the file you used
   - what you expected, and what happened, quoting the words on screen
   - evidence: a screenshot or file under `docs/qa/`
   - how often it happens (always, sometimes, once)
4. **What worked well**, briefly.
5. **What you could not test**, and why.

Commit your report and the files it cites on this branch. Don't push and don't merge: the main session reviews and merges.

## Before you say "done"

- Every issue has steps someone else can follow and get the same result.
- Say how long you spent and how many scenarios you ran.
- List anything in this brief you couldn't follow, and why.
