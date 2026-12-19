# Stuck candidates

Every Monday, this turns the Discovered export into one short email per hiring manager: which candidates are stuck, why, for how many days, and what to do next. You check everything first and send the emails yourself.

It is a page that opens straight from your computer. There is nothing to install, and your file never leaves your computer.

---

## For the office manager: every Monday

**Before you start:** export last week's applicants from Discovered as a CSV or Excel file.

1. **Open the tool.** Double-click `index.html`. It opens in your web browser (Chrome or Edge).
2. **The first time only:** fill in "Set up once" with your name, your email and the company name, then press **Save**. Emails are signed with your name. Candidates with no hiring manager come to you.
3. **Drop in the file.** Drag the export onto the page, or press **Choose a file**.
   - Below the drop area, look at "Dates in my file are written". Leave it on **Month first** (11/25/2026) unless your dates are written day first (25/11/2026). The tool remembers your choice.
   - Days are counted up to today. If the file is from an earlier day, press **Change date**, pick that day and press **Use this date**.
4. **Check the summary.** You see how many candidates are stuck, coming up, and so on. "All rows accounted for" means nothing in the file was lost.
   - **Who gets which list:** type each manager's email the first time, then press **Save emails**. Next week they are filled in for you.
   - **Things to know:** short cards about anything odd in the file, such as a missing manager or two records for one person. Each card says what the tool did about it.
5. **Send the emails.** Press **Next: the emails**. For each manager:
   - press **Copy and open email**, paste with Ctrl+V, look it over and press send in your email app. (**Copy email** copies it for any email app, and **Download draft** gives a file that opens in Outlook.)
   - tick **Mark as sent**, on the manager's card or right under the send buttons. It shows the time, such as "Sent at 10:42". Taking a tick off asks first.
   - **If you're interrupted**, close the page. Later, drop the same file again: your ticks come back, so you can see who already has their list, and Send opens on the next one to send. If you finish on another day, the tool reminds you to set the date back. If someone exported a new file meanwhile, Check and Send tell you which lists already went out that day.
6. **Keep a record.** Once every list is sent, **Download spreadsheet** gives every row, what happened to it and whether its list went out. **Download report to print** saves a page you can print: each manager's list, when it was marked as sent, the address it went to, what it held, and anything that changed after.

That's it. It should take about ten minutes.

### Good to know

- **Nothing is sent for you.** You see every email before it goes.
- **Your settings are saved in this browser, on this computer.** That includes manager emails and stage names. Clearing your browsing data, or using a private window, removes them. Use **Settings → Download a backup** now and then, and **Load from a file** to bring them back.
- **If the tool can't use a file**, it says why and what to do. Nothing is half done. That includes dropping the tool's own spreadsheet by mistake instead of the export.
- **To change the rules**, open **Settings**. You can change how many days count as stuck, rename or add hiring stages, and edit the email wording.

---

## For reviewers: run it in under 10 minutes

**You need:** Chrome or Edge, and Node.js 18 or newer (built and tested on Node 22) for the tests and the command line. There is no `npm install` and nothing is downloaded: every library is in the repository.

```
git clone https://github.com/raghuveer88/Hiring-Stuck.git
cd Hiring-Stuck
```

1. **The page.** Double-click `index.html`, then drop in `samples/discovered-sample.csv`. Press **Change date**. The box already shows 30 Nov 2026, the day the sample was exported, so press **Use this date**. You should see the hand-checked answer: 23 stuck, 11 coming up, 5 need a check, 1 fine for now, 4 closed and 3 duplicates. That adds up to all 47 rows.
2. **The tests.** `node --test` runs 765 tests in about 10 seconds. They include the sample's hand-checked answer, every messy file and a 100,000-row file.
3. **The command line.** It uses the same engine as the page:
   ```
   node bin/stuck.js samples/discovered-sample.csv --as-of 2026-11-30
   ```
   It prints the summary and saves a draft email (`.eml`) and a text copy for each manager, plus `all-rows.xlsx` and `report.html`, in `out/2026-11-30/`. Run `node bin/stuck.js --help` for the options.
4. **Messy files.** Any file in `fixtures/messy/` or `qa/files/`, counted up to the same day. Use your own `--out` folder, so the sample's emails stay apart:
   ```
   node bin/stuck.js fixtures/messy/conflicts.csv --as-of 2026-11-30 --out out/messy
   ```
   Each file's expected result is in `fixtures/messy/expected.json`. A case there with `"dateOrder": "dayFirst"` also needs `--date-order day-first`.
5. **Big files.** Make one, then run it. The made-up dates fit 30 Nov 2026 too.
   ```
   node tools/make-big-file.js --rows 100000 --out out/big-100k.csv
   node bin/stuck.js out/big-100k.csv --as-of 2026-11-30 --out out/big
   ```
   For an Excel file: `node tools/make-big-file.js --rows 100000 --xlsx --out out/big-100k.xlsx`.

## What's where

| The brief asks for | Where it is |
| --- | --- |
| The result | This repository: `index.html`, `src/` (the engine), `ui/` (the screens), `bin/stuck.js` (command line) |
| The definition of "done" | [`DEFINITION.md`](DEFINITION.md), written before any code, with the questions I would ask the customer. [`docs/definition-of-done.md`](docs/definition-of-done.md) checks each point. |
| Evidence I checked my work | [`docs/evidence/README.md`](docs/evidence/README.md): its Quick look has the test output (765 pass, 0 fail) and screenshots and command-line output of the tool on normal and messy input. Below that: first-time-user tests, the QA report and what was done about each issue |
| Raw agent session logs | Shared separately with the submission. They include personal details, so they are not in this public repository. |
| The short write-up and note | [`WRITEUP.md`](WRITEUP.md): what I built, how I worked with the agents, what I'd build next and what can be reused |
| How it was planned and split | [`PLAN.md`](PLAN.md), the session briefs in [`docs/briefs/`](docs/briefs/), the working rules in [`CLAUDE.md`](CLAUDE.md) |

## How it is put together

- **One engine, two front doors.** `src/` reads the file, applies the rules and builds the emails. The page (`index.html` with `ui/`) and the command line (`bin/stuck.js`) both use it, so they always give the same answer.
- **Plain JavaScript, no build step.** The page has to work when opened from disk, so it uses no modules and makes no network requests. The only outside library, SheetJS for Excel files, is in `vendor/`.
- **Rules are settings, not code.** Status names, stages, day limits, column names and email wording are in `settings.js`. The office manager changes the common ones on the Settings screen.
- **No row is ever dropped.** Every row ends up in exactly one group, or is set aside with a reason. If the totals ever fail to add up, sending is locked.

## Known limits

- Nothing is sent automatically; she sends each email herself. That is on purpose for a first version.
- Settings and the "Mark as sent" record live in the browser. A private window forgets them when it closes, and the page can't tell it is in one. "How saving works" in Settings explains this. If the browser blocks saving, Send says the ticks won't be kept, and closing the page asks first.
- "Mark as sent" is a tick she gives. The tool can't see her email app, so it records what she marks, not what her email app sent.
- Tested in Chrome and Edge on Windows. Other browsers should work but were not tested.
- 200,000 rows work. At that size the spreadsheet is about 50 MB and takes about 16 seconds to make.
