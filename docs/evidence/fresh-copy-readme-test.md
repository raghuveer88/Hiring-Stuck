# Fresh-copy README test

Run on 17 Dec 2026, on a clean `git clone` of commit 50e80f3, by a fresh agent that had seen none of the project. Its brief: as a reviewer, follow only `README.md` and time it, then read the office manager's part as a non-technical reader and check that every button it names exists. It could open the page only through headless Chrome (`tools/browse.js`), so it couldn't test the real clipboard.

Its report is below, word for word, except that paths on the user's computer are shortened to `<scratch>`. After it: what was done about each finding.

---

## Reviewer run of the fresh copy, using only README.md

**Bottom line:** everything the README promises works. All four reviewer steps pass and every label from Part 2 exists with the same words. The problems are small: a few steps in the README are missing, and there are two inconsistencies in the tool's own behaviour. Nothing was edited in the copy: `git status` is clean, and I wrote output only under `out/`, which is gitignored.

### Part 1 timing
- I started reading the README at 09:05:50 and finished step 4 at 09:08:32. That is 2 min 42 s for me.
- The machine work is small: about 6 s for the tests, 0.5 s to make the big file, and 11.6 s for the 100,000-row command-line run. A person clicking and reading will be slower, but should still fit well inside 10 minutes.

### Each step
1. **The page: pass.** I opened `index.html` headless, loaded the sample, pressed Change date and then "Use this date". The page showed 23 stuck, 11 coming up, 5 need a check, 1 fine for now, 4 closed, 3 duplicates and "All 47 rows accounted for", exactly as the README says. No page errors.
2. **The tests: pass.** `node --test` gave `tests 651, pass 651, fail 0, cancelled 0, skipped 0, duration_ms 5731.6`. The README says 651 tests in about 10 seconds; it ran faster. The sample test and a "100,000 rows are read in well under a second" test are both in the output.
3. **The command line: pass.** `node bin/stuck.js samples/discovered-sample.csv --as-of 2026-11-30` printed the same totals as the page. `out/2026-11-30/` holds `dana-wu`, `mike-torres` and `no-manager` (.eml and .txt each), plus `all-rows.xlsx` and `report.html`. `--help` works and is clear.
4. **Messy and big files: pass.**
   - `empty.csv`, `headers-only.csv` and `pdf-renamed.csv` each stop with a plain-English message and a "What to do" line. Exit code 1, no stack trace. On the page they give the same messages.
   - `windows-1252.csv` gave 1 stuck and 1 coming up, and the accented names (José Núñez, Renée Côté) came out right.
   - `day-first-order.csv` with `--date-order day-first` gave 3 / 1 / 1, which matches `expected.json`.
   - `node tools/make-big-file.js --rows 100000 --out out/big-100k.csv` made 100,001 lines. The command line showed "All 100000 rows accounted for" and the totals add up (70604 + 6896 + 788 + 751 + 19973 + 988). The page gave the same totals.
   - `--xlsx` made a 10,000-row Excel file, and the command line read it fine.

### Where the README and reality differ
- **Step 1 leaves out a button.** "Press **Change date** and pick **30 Nov 2026**" is not enough. The date box opens already showing 30-11-2026, taken from the file's latest status date. You must then press **Use this date**, which the README never mentions.
  - Suggested rewrite: "Press **Change date**. The box already shows 30 Nov 2026, the day the sample was exported. Press **Use this date**."
- **Step 4 leaves out `--as-of`.** `expected.json` is worked out "Counted up to Mon 30 Nov 2026", but the README gives no command for the messy files. Without `--as-of`, today's date is used and the results don't match. For example, `conflicts.csv` gives 5 stuck / 0 coming up instead of the expected 2 / 3. Some cases, like `day-first-order.csv`, also need `--date-order day-first`, and `expected.json` only notes this inside a case's `settings` field.
  - Suggested rewrite: "Run `node bin/stuck.js fixtures/messy/<file> --as-of 2026-11-30 --out out/messy`. A case in expected.json with `"dateOrder":"dayFirst"` also needs `--date-order day-first`."
- **Re-runs leave old files behind.** Running a messy file with the default output folder overwrites the sample's emails in `out/2026-11-30/` without warning, and leaves stale files there. After `windows-1252.csv`, the sample's `no-manager.eml` and `no-manager.txt` were still in the folder. This is why the rewrite above adds `--out out/messy`. The command line could also clear or warn.
- **"Use `--xlsx` for an Excel file"**, applied to the command as given, writes an Excel file named `out/big-100k.csv` and overwrites the CSV. The tool still reads it correctly, but the name is misleading.
  - Suggested rewrite: "For an Excel file: `node tools/make-big-file.js --rows 100000 --xlsx --out out/big-100k.xlsx`."
- **The big file's run command is missing.** The README says "The made-up dates fit 30 Nov 2026" but doesn't give the command.
  - Suggested addition: `node bin/stuck.js out/big-100k.csv --as-of 2026-11-30 --out out/big`

### Part 2: the office manager's labels
Every label was found with the same words: Set up once, Save, Choose a file, "Dates in my file are written", Month first (on by default), Change date, Save emails, Things to know, Next: the emails, Copy and open email, Download draft, Mark as sent, Download spreadsheet, Settings, Download a backup, Load from a file.

Small differences:
- The button reads "Download spreadsheet (all 47 rows)".
- "Mark as sent" is a tick box that turns into "Sent".
- There is an extra **Copy email** button the README doesn't mention.
- Settings is left with "Back to the steps".

Each claim I could check held:
- Manager emails were filled in again after a browser restart.
- Day first was remembered after a reload.
- The backup downloaded, and Load from a file restored it into an empty browser.
- The draft (.eml) and the spreadsheet both downloaded.

I could not test the real clipboard or email-app opening. Headless Chrome blocks the clipboard ("Document is not focused"). The page handled it with a plain-English message: "The browser didn't let the tool copy the email. It is selected for you: press Ctrl+C…".

### Things that would confuse someone non-technical
- **Set up once vs. the Check screen.** If you type an @example.com address in Set up once, Save says "Saved in this browser on this computer." The Check screen then says "Your own email isn't set yet: add it in Settings", while Settings shows the address and "Goes to you: ana@example.com". A reviewer testing with a made-up address is quite likely to hit this. With a real-looking address it worked: "You (ana@acmeservices.co)".
- **"check 'Dates in my file are written'"** reads like ticking a box, but it's a choice between two options.
  - Suggested rewrite: "look at 'Dates in my file are written' below the drop area."
- **The Change date step** under step 3 also needs "then press **Use this date**".
- **When a file is old, the Check screen shows two "Change date" buttons** (one in the header line, one in the warning). This is harmless but repetitive.

### Small things outside the README
- **Numbers are formatted unevenly.** The page shows "70,604" in the totals but "28110 stuck" in the manager rows. The command line prints "7404 of the 14997" next to "7,379 more".
- **Piped output crashes.** Piping the command line into `head` prints an `EPIPE` stack trace. Only developers would see it, but it is a stack trace.

Screenshots and step files are in `<scratch>\fresh-agent\` (the `shots` folder there holds the page screenshots and downloads). The full test output is `<scratch>\fresh-agent\test-output.txt`.

---

## What was done about each finding

| Finding | What was done |
| --- | --- |
| Step 1 doesn't mention "Use this date" | Fixed in the README, for both the reviewer and the office manager. |
| Step 4 has no command, and no `--as-of` | Fixed: the README gives the command, with `--as-of 2026-11-30` and its own `--out` folder, and says when `--date-order day-first` is needed. |
| Re-runs leave old files behind, "without warning" | Checked again. The command line does warn: "This folder also has drafts from an earlier run: no-manager.eml and no-manager.txt. They are not this run's lists. Delete them or move them before you send anything." (QA-8). It names them but never deletes her files. The README now uses a separate `--out` folder anyway. |
| `--xlsx` with a `.csv` name | Fixed: the README gives the full command with an `.xlsx` name. |
| No command to run the big file | Added to the README. |
| An example.com address: Setup saved it, Check said "not set" | Reproduced, then fixed. An old rule treated every example.com address of hers as not set, from when the standard settings shipped `office@example.com`. Now only that one old address counts as not set (`ui/store.js`, `test/ui-store.test.js`), and Check shows "You (ana@example.com)". |
| "check" reads like a tick box | Fixed: "look at". |
| Two "Change date" buttons on an old file | Left as it is: one is in the date line, and one is in the warning that tells her to use it. |
| Counts without commas ("28110 stuck", "7404 of the 14997") | Fixed. One helper, `messages.num`, writes every count with commas: totals, chips, email headings, notes and the command line. Row numbers stay plain, as in a spreadsheet. Checked on 100,000 and 200,000 rows. |
| A stack trace when the output is piped into `head` | Fixed: the command line stops quietly (exit 0). `test/cli.test.js` cuts the output short and checks there is no stack trace; the same test against the old script gets exit 1 and EPIPE. |
| **Copy email** isn't in the README | Added. |
