# QA report: Stuck candidates tool

Tested by: a QA engineer who had not seen the project before, working only from `docs/briefs/qa-test.md`.
Tested on: Windows 11, Chrome 158 and Edge (headless, driven over the DevTools protocol), Node 22, Excel (only to re-save test files). The computer's region is English (India), so Excel writes dates day first.
Date of testing: Wed 16 Dec 2026, 23:45 to Thu 17 Dec 2026, about 00:45 (US Central time, by the computer's clock).

All paths below are relative to the repository root. Evidence is in `docs/qa/evidence/`. Test files are in `qa/files/`, settings backups in `qa/settings/`, and browser step lists in `qa/scenarios/`. Run a step list with `node qa/qa-browse.js qa/scenarios/<name>.json --port 97xx --out out/qa/<folder>`.

## 1. Summary

**Verdict: works end to end, but not ready to hand over yet.** The main path (drop the file, check, send) works in Chrome and Edge, and from the command line. The counting rules match the Settings screens exactly: an independent checker compared 3,180 candidate-days and found no differences. Broken and hostile files are refused or handled safely, and the page makes no network requests. But in some ordinary weeks the emails come out wrong, and nothing makes the office manager suspect it:

- a candidate who applies again is hidden behind their old Hired or Rejected record (QA-1);
- dates that Excel re-saved day first are partly misread (QA-2);
- a tab left open since Friday counts the days up to Friday (QA-3).

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 6 |
| Minor | 21 |
| Cosmetic | 4 |
| **Total** | **31** |

**Top 3 fixes**

1. **Duplicate rule.** A closed record should never hide a newer open application for the same job. Two different names that share one email address should not be merged into one person (QA-1, QA-4).
2. **Dates.** Work out "today" again when a file is dropped (QA-3). When a file's dates are plainly day first, read the whole column day first, or hold back the dates that could be read either way (QA-2).
3. **Nothing should vanish quietly.** A stale second tab must not wipe saved emails (QA-5). "Needs a check" rows must reach someone, or the screens must say they won't (QA-6). Invalid day limits must not be thrown away without a word (QA-11).

## 2. What I tested

93 scenarios, listed below. Many cover several files, settings or browsers. Result: **Pass** means it works as the screens describe; **Partly** means it works but has a minor problem; **Fail** means wrong or missing results, or lost work.

### A. The main path (browser)

| # | Scenario | How | Result | Issue |
|---|---|---|---|---|
| A1 | First visit: setup card, type name, email and company, Save | browser | Pass | |
| A2 | First visit: Skip for now | browser | Partly | QA-15 |
| A3 | Drop the sample by real drag and drop | `dropFile` step | Pass | |
| A4 | Choose the file with the button, by keyboard (Enter) | browser | Pass | |
| A5 | Change date to 30 Nov; totals match my hand count (23 / 11 / 5 / 1 / 4 / 3) | sample | Pass | |
| A6 | Total cards filter the table; search with `o'brien`, `(.*`, `mike` | check-filters | Pass | |
| A7 | Type managers' emails on the Check screen and save; bad addresses refused (spaces, commas, `?bcc=`) | week2-emails | Pass | |
| A8 | Copy and open email: mailto has To and an encoded subject; the list is copied | clipboard-real | Pass | |
| A9 | Copy email (text and HTML copied) | clipboard-real | Pass | |
| A10 | Download draft: `.eml` opens as an unsent draft, headers encoded properly | Chrome and Edge | Pass | |
| A11 | Download spreadsheet: 47 rows, 17 columns, every cell text, no formulas (checked in Excel) | Chrome and Edge | Pass | |
| A12 | Download report, print to PDF | Chrome | Pass | |
| A13 | Mark as sent and the "x of 3 lists sent" bar | browser | Pass | |
| A14 | Whole path in Edge; its downloads match the command line's cell for cell | Edge | Pass | |
| A15 | "This file may be an old export" note when today is 17 Dec | browser | Pass | |

### B. The rules

| # | Scenario | How | Result | Issue |
|---|---|---|---|---|
| B1 | Independent checker, calendar days, every date 1 Nov 2026 to 10 Jan 2027 | `qa/oracle.py` | Pass (0 mismatches) | |
| B2 | Same checker with weekdays only | `qa/oracle.py` | Pass (0 mismatches) | |
| B3 | Weekends: Friday and Saturday dates, weekday counting | weekends.csv | Pass | |
| B4 | Year end, leap day, US clock change | year-end, leap, dst | Pass | |
| B5 | Score in "Send Assessment" counts as done | scores.csv | Pass | |
| B6 | "Consider closing" threshold | oracle | Partly | QA-22 |
| B7 | Exact copies, email case and spaces | people-dupes.csv | Pass | |
| B8 | Candidate re-applies after Rejected or Hired | reapplied.csv | **Fail** | QA-1 |
| B9 | Two people sharing an email; two "John Smith" with no email | people-dupes.csv | **Fail** | QA-4 |
| B10 | Two records where one has an unknown status or no date | people-dupes.csv | Partly | QA-13 |
| B11 | Advanced: keep the newer record | keep-newer.json | Pass | |
| B12 | "Also applied" for people in two jobs | sample | Pass | |

### C. Files

| # | Scenario | How | Result | Issue |
|---|---|---|---|---|
| C1 | UTF-8 with and without BOM | enc-utf8-* | Pass | |
| C2 | Windows-1252 (accents) | enc-cp1252 | Pass | |
| C3 | UTF-16 tab-separated (Excel "Unicode text") | enc-utf16-tab, sample-excel-unicode | Pass | |
| C4 | Semicolons, tabs, LF-only and CR-only line ends | enc-* | Pass | |
| C5 | Quoted fields with commas, quotes and line breaks; an unclosed quote | quoted-* | Pass | |
| C6 | Blank lines, whitespace-only rows, short rows | blank-lines, whitespace-only, cols-short-rows | Pass | |
| C7 | Columns renamed, reordered, extra, odd capitals | cols-* | Pass | |
| C8 | No Status column; no name and no email column | cols-no-status, cols-no-name-no-email | Pass (refused, clear message) | |
| C9 | No Status Date column | cols-no-date | Partly | QA-7 |
| C10 | No Hiring Manager column (all go to her) | cols-no-manager-col | Pass | |
| C11 | Two Status columns | cols-two-status | Partly | QA-25 |
| C12 | Title line above the headers | title-row | Partly | QA-24 |
| C13 | Sample re-saved by Excel as .xlsx, .xls, CSV, CSV UTF-8 | sample-excel.* | Pass | |
| C14 | Sample re-saved by Excel as CSV on a day-first computer | sample-excel-csv | **Fail** | QA-2 |
| C15 | .xlsx with real dates, date-times at 23:59:59 and 00:00:01, formulas, text dates | xl-* | Pass | |
| C16 | .xlsx with the data on the second sheet | xl-second-sheet | Partly | QA-24 |
| C17 | Not an export: PDF, PNG, text, JSON, bank CSV, zip named .xlsx, empty, header only | not-export*, fake.xlsx and others | Pass (refused, clear messages) | |
| C18 | 30 date styles | dates-odd | Partly | QA-17 |
| C19 | Status spelling, case and spaces, On Hold, Withdrawn | status-variants | Partly | QA-18 |
| C20 | Manager name variants and placeholders | managers-variants | Partly | QA-14 |
| C21 | Hostile names (HTML, script, `=HYPERLINK`), long names, accents | people-odd | Pass | |
| C22 | 5,000, 50,000, 100,000 and 140,000 rows | big-* | Pass (0.2 s at 5k, 1.2 s at 50k) | |
| C23 | 200,000 rows | big-200k | **Fail** | QA-19 |
| C24 | 40 managers | many-managers | Pass | |
| C25 | Two files dropped at once | drop-two-files | Partly | QA-26 |

### D. Settings

| # | Scenario | How | Result | Issue |
|---|---|---|---|---|
| D1 | Change day limits and save; the results update in the middle of a run | settings-midflow | Pass | |
| D2 | Day limits -3 and 1.5 | settings-typed-minus3 | **Fail** | QA-11 |
| D3 | Day limit 0, and very large limits | limits-zero, limit-huge | Pass | |
| D4 | Leave with unsaved changes; go back to the standard settings | settings-unsaved-and-reset | Pass | |
| D5 | Download a backup and load it back | browser | Pass | |
| D6 | Load broken, empty, non-settings, hostile, future-version, no-stages and wrong-type backups | qa/settings/* | Pass (all refused with messages) | QA-31 |
| D7 | New status in the file: pick a stage, save, remembered after reload | new-status-pick | Pass | |
| D8 | Move a status to another stage, Undo | status-in-two-stages | Pass | |
| D9 | Delete a stage: blocked while it has names; allowed after; its rows go to Needs a check | stage-delete, stage-delete-button | Pass | |
| D10 | Date order: day first | day-first.json | Pass | |
| D11 | No manager: a chosen person for each job | per-job-routing, per-job-routing-2 | Pass | |
| D12 | Email wording and placeholders | email-templates | Partly | QA-16 |
| D13 | Emails without "Coming up" and "Needs a check" | emails-without-checks | **Fail** | QA-6 |
| D14 | Skip managers with nothing to report (on and off) | emails-without-checks | Pass | |
| D15 | One email address for two managers | same-email-two-managers | **Fail** | QA-9 |

### E. Real weeks and real habits

| # | Scenario | How | Result | Issue |
|---|---|---|---|---|
| E1 | Week 1, then week 2 with a new manager; settings and emails remembered after closing the browser | week1-mark-sent, week2, week2-emails | Pass | |
| E2 | "Mark as sent" does not carry over into next week | week2 | Pass | |
| E3 | Page left open from Friday to Monday | friday-to-monday | **Fail** | QA-3 |
| E4 | Page open across midnight | midnight | **Fail** | QA-3 |
| E5 | Two tabs open at once | two-tabs | **Fail** | QA-5 |
| E6 | Reload, close, browser Back and "Upload (done, go back)" during Send | reload-mid-send, back-button-print-slow, back-to-upload | **Fail** | QA-10 |
| E7 | Private window | private-window-1, -2 | Pass | QA-31 |
| E8 | Browser blocks storage | blocked-storage | Pass | QA-31 |
| E9 | Browser storage full | full-storage | Partly | QA-27 |
| E10 | Time zones: Chicago, London, Kolkata, Pago Pago (UTC−11), Kiritimati (UTC+14) | timezone | Pass (identical totals) | |
| E11 | Dates picked far away (1990, 2099) and a blank date | date-1990, date-2099, check-filters | Partly | QA-20 |
| E12 | Monday job: setup, file, emails, send all three | monday-job | Pass | |

### F. Keyboard, screens and speed

| # | Scenario | How | Result | Issue |
|---|---|---|---|---|
| F1 | Whole path by keyboard only | keyboard-only, keyboard-check-send, keyboard-send | Pass | |
| F2 | Visible focus on every control | focus-ring, focus-ring-all-screens | Partly | QA-12 |
| F3 | Phone width (360 × 800) and tablet width (768): no sideways scrolling | small-360, small-768 | Partly | QA-28 |
| F4 | Slow computer (CPU 6 times slower), 5,000 rows | back-button-print-slow | Pass (1.3 s) | |
| F5 | Print the Send screen | back-button-print-slow | Pass | |
| F6 | No network requests in any run | every scenario | Pass | |

### G. Command line

| # | Scenario | How | Result | Issue |
|---|---|---|---|---|
| G1 | `--help`, sample run, totals match the browser | CLI | Pass | |
| G2 | Every file in `qa/files/` | `qa/run_cli_all.sh` | Pass (results as in section C) | |
| G3 | Every settings file in `qa/settings/` | CLI | Pass | |
| G4 | Bad arguments: no file, missing file, folder, bad dates, unknown option | CLI | Pass | QA-31 |
| G5 | Settings files the page refuses | CLI | Partly | QA-21 |
| G6 | Running twice into the same folder | CLI | **Fail** | QA-8 |
| G7 | No settings file: what address the drafts use | CLI | Partly | QA-15 |
| G8 | CLI and browser give the same emails and spreadsheet | CLI and Edge | Pass | |

Totals: 93 scenarios. 63 pass, 18 partly, 12 fail.

## 3. Issues

Most severe first. "Steps" use the browser unless they say CLI. "Every time" means every run I made of that scenario, at least twice.

### Major

#### QA-1. A candidate who applies again is left off every list, hidden behind their old Hired or Rejected record

- **Severity:** major. **Kind:** bug.
- **File:** `qa/files/reapplied.csv`. Omar Haddad, Plumber: Rejected on 15 Sep, then New candidate on 20 Nov. Lucy Park, Plumber: Hired on 1 Jun, then Interview Requested on 25 Nov. Ben Ode: Offer Sent on 2 Nov.
- **Steps:** 1. Open `index.html`. 2. Change date, 2026-11-30, Use this date. 3. Drop `qa/files/reapplied.csv`. 4. Read the totals and Things to know. 5. Next: the emails. Read Mike Torres's email. CLI: `node bin/stuck.js qa/files/reapplied.csv --as-of 2026-11-30`.
- **Expected:** Omar and Lucy are live candidates again. Omar ("New candidate since 20 Nov, 10 days") and Lucy ("Interview Requested since 25 Nov, 5 days") should be on Mike's list as stuck. A record closed months ago should not hide a newer open one.
- **Actual:** "Stuck 1, Closed 2, Duplicate 2". Mike's email lists only "Ben Ode · Plumber · Offer Sent since 2 Nov · 28 days". The spreadsheet says row 3 is "Duplicate: earlier stage, row 2 kept" and row 5 is "Duplicate: earlier stage, row 4 kept". The only hint is the card "Two candidates have two different records for the same job. The record further along was kept for each: Omar Haddad, Plumber (rows 2 and 3) and Lucy Park, Plumber (rows 4 and 5). Please check them in Discovered." With Advanced set to "The one whose status changed most recently", all three are listed correctly.
- **Why it matters:** this rule is on the Settings screens ("If one person has two records for the same job, the tool can keep the one further along"), so the tool does what it says. But the rule treats Hired and Rejected as the furthest stages, so for a real business it hides exactly the people who need a call. Re-applying is common in trades hiring. The same rule keeps Tara Reyes's 24 Nov "Offer Sent" record over her 30 Nov "New candidate" record in the sample (rows 24 and 25). That one may be right, but it shows the rule never looks at the dates.
- **Evidence:** `docs/qa/evidence/qa1-reapplied-cli.txt`, `qa1-reapplied-all-rows.txt`, `qa1-reapplied-browser.log`, `qa1-reapplied-check.png`, `qa1-reapplied-cli-keep-newer.txt`.
- **Frequency:** every time (CLI twice, browser once).

#### QA-2. Dates that Excel saved day first are partly misread, and the wrong days go into the emails

- **Severity:** major. **Kind:** bug.
- **File:** `qa/files/sample-excel-csv.csv`. This is the sample opened in Excel on a computer set to English (India) and saved as CSV. Excel rewrote 2026-11-10 as `10-11-2026`.
- **Steps:** 1. Open `index.html`. 2. Change date to 2026-11-30. 3. Drop the file. 4. Open Dana Wu's email. CLI: `node bin/stuck.js qa/files/sample-excel-csv.csv --as-of 2026-11-30`.
- **Expected:** the tool has already found 17 dates in this column that only make sense day first, such as "17-11-2026" and "28-11-2026". So the other dates in the same column should be read day first too, or at least held back under "Needs a check".
- **Actual:** the card says "17 dates only make sense day first. For example 25/11/2026. The tool reads dates month first, so these are under "Needs a check". If your export writes dates day first, change Date order under Settings, Advanced." The other dates in the column are still read month first, with no warning. Kai Lopez (`10-11-2026`, that is 10 Nov) is read as 11 Oct. Dana's email puts him under "Waiting more than 45 days: consider closing these" as "since 11 Oct · 50 days". He has really waited 20 days. The totals drop from 23 stuck to 14 stuck, with 22 needing a check. With Date order set to day first, the same file gives "since 10 Nov · 20 days".
- **Evidence:** `docs/qa/evidence/qa3-excel-dayfirst-cli.txt`, `qa3-excel-dayfirst-rows.txt` (how each date was read), `qa3-excel-dayfirst-dana-email.txt`, `qa3-excel-dayfirst-cli-with-dayfirst-setting.txt`.
- **Frequency:** every time. It only happens when the file was saved on a day-first computer, but then every date with a day of 12 or less is at risk.

#### QA-3. A page left open overnight or over the weekend keeps counting to the day it was opened, and says she picked that date

- **Severity:** major. **Kind:** bug.
- **File:** `samples/discovered-sample.csv`. Scenarios: `qa/scenarios/friday-to-monday.json`, `qa/scenarios/midnight.json`. My test tool moves the page's clock forward; I did not wait for real.
- **Steps:** 1. On Friday 27 Nov at 16:00, open `index.html`. It says "Days are counted up to today, Fri 27 Nov 2026." 2. Leave the tab open. 3. On Monday 30 Nov at 09:00, drop the sample.
- **Expected:** "Days counted up to Mon 30 Nov 2026 (today)", with 23 stuck.
- **Actual:** "Days counted up to Fri 27 Nov 2026 (a date you picked)". Stuck 18, Coming up 8, Needs a check 16. A card says "11 status dates are after Fri 27 Nov. A status can't change in the future, so these are under "Needs a check"." The emails say "as of Fri 27 Nov". The same happens across midnight: opened on Wed 16 Dec at 23:59:45 and dropped at 00:00:06 on Thursday, it says "Days counted up to Wed 16 Dec 2026 (a date you picked)", with the subject "(as of Wed 16 Dec)".
- **Why it matters:** leaving last week's tab open is the normal Monday for a busy person. The counts are wrong, and the words tell her she chose that date.
- **Evidence:** `docs/qa/evidence/qa4-friday-to-monday.log`, `qa4-friday-to-monday-check.png`, `qa4-midnight.log`.
- **Frequency:** every time (4 runs).

#### QA-4. Two people who share an email address, or share a name and have no email, are merged, and one disappears

- **Severity:** major. **Kind:** bug.
- **File:** `qa/files/people-dupes.csv`. Maria Garcia and Luis Garcia both use `garcia.family@example.com` for the same Plumber job. Two "John Smith" rows have no email, the same job, and different statuses.
- **Steps:** as in QA-1, with this file. Read the cards and Mike Torres's email.
- **Expected:** two different names are two people. Both should be listed, or both put under "Needs a check".
- **Actual:** Luis Garcia ("New candidate", 25 Nov) is set aside: "Duplicate: earlier stage, row 6 kept". The card says "One email address has different names: Maria Garcia and Luis Garcia. They were treated as one person (garcia.family@example.com). Please check them in Discovered. Rows 6 and 7." The second John Smith ("New candidate", 27 Nov) is set aside the same way. Mike's email has Maria and one John Smith only.
- **Evidence:** `docs/qa/evidence/qa2-people-dupes-cli.txt`, `qa2-people-dupes-all-rows.txt`, `qa2-people-dupes-mike-email.txt`, `qa2-people-dupes-browser.log`.
- **Frequency:** every time. Less common than QA-1, but a family email or a common name is not rare.

#### QA-5. With two tabs open, saving Settings in one tab wipes the email addresses saved in the other

- **Severity:** major. **Kind:** bug (lost data).
- **File:** `samples/discovered-sample.csv`. Scenario: `qa/scenarios/two-tabs.json`, with its own browser profile.
- **Steps:** 1. Tab A: open `index.html`, fill in setup, open Settings and leave it open. 2. Tab B: open `index.html`, drop the sample, type Dana's and Mike's emails, press Save emails. 3. Back in tab A, change Company name and press Save changes. 4. In tab B, reload and drop the sample again.
- **Expected:** both emails are still saved, or tab A warns that its copy of the settings is out of date.
- **Actual:** "2 managers' emails are missing. Add them and save, and they are remembered next time." Both show "No email yet". After step 3, saved storage holds only the company details.
- **Evidence:** `docs/qa/evidence/qa5-two-tabs.log`.
- **Frequency:** every time (2 runs).

#### QA-6. With "Needs a check" turned off for emails, the screens still say those candidates are on this week's lists, and they reach nobody

- **Severity:** major. **Kind:** bug.
- **Files:** `samples/discovered-sample.csv`; settings `qa/settings/no-check-no-coming-no-skip.json`, the same as unticking "Coming up this week" and "Needs a check" under Settings, Emails.
- **Steps:** 1. Load the settings file (Settings, Load from a file). 2. Change date to 2026-11-30. 3. Drop the sample. 4. Next: the emails.
- **Expected:** Advanced, "Always on" says: "These keep candidates from going missing, so no setting can turn them off", and "A status the tool doesn't know, or a missing, unreadable or impossible date, always goes to "Needs a check"". So those rows should still reach someone. At the least, the screens should say they aren't in any email.
- **Actual:** the Check screen shows "Needs a check 5". The Send screen cards say "12 stuck · 5 coming up · 2 need a check" for Dana. Dana's preview has only "Act now · 12", with no coming-up or needs-a-check section. The CLI says "Needs a check 5 on this week's lists". The 5 candidates with no status date are in nobody's email.
- **Evidence:** `docs/qa/evidence/qa6-emails-without-checks.log`, `qa6-no-check-send.png`, `qa6-emails-without-checks-cli.txt`.
- **Frequency:** every time.

### Minor

#### QA-7. An export without a Status Date column is accepted, and every open candidate is reported as having "no status date"

- **Severity:** minor. **Kind:** usability.
- **File:** `qa/files/cols-no-date.csv` (the sample without its Status Date column).
- **Steps:** change date to 30 Nov and drop the file. CLI: `node bin/stuck.js qa/files/cols-no-date.csv --as-of 2026-11-30`.
- **Expected:** the same as for a missing Status column: say the column is missing and what to do.
- **Actual:** "Stuck 0, Needs a check 42". The card says "42 candidates have no status date. They're under "Needs a check" on their manager's list. Rows 2, 3, 4, 5, …". Three emails are made that contain only "status date missing" lines.
- **Evidence:** `docs/qa/evidence/qa7-cols-no-date-cli.txt`.
- **Frequency:** every time.

#### QA-8. CLI: running again into the same folder leaves the old drafts next to the new ones

- **Severity:** minor. **Kind:** safety.
- **Steps (CLI):** 1. `node bin/stuck.js samples/discovered-sample.csv --as-of 2026-11-30 --out out/qa/rerun/twice`. 2. `node bin/stuck.js qa/files/reapplied.csv --as-of 2026-11-30 --out out/qa/rerun/twice`.
- **Expected:** the folder holds only this run's files, or the tool says old files are there.
- **Actual:** the second run lists "mike-torres.eml, mike-torres.txt, all-rows.xlsx, report.html". But `dana-wu.eml`, `dana-wu.txt`, `no-manager.eml` and `no-manager.txt` from the first run are still in the folder, and nothing says so. "Open each .eml file to get a draft in your email app" would send last run's list to Dana.
- **Evidence:** `docs/qa/evidence/qa9-cli-same-folder-twice.txt`.
- **Frequency:** every time.

#### QA-9. The same email address can be given to two managers without a warning

- **Severity:** minor. **Kind:** safety.
- **Steps:** 1. Change date to 30 Nov and drop the sample. 2. Type `mike.torres@acmehome.test` for Dana Wu and for Mike Torres. 3. Save emails. 4. Next: the emails.
- **Expected:** a warning such as "This address is also used for Mike Torres."
- **Actual:** no warning. The Send screen shows Dana Wu with "mike.torres@acmehome.test", so Dana's candidates would go to Mike. One slip of copy and paste is enough.
- **Evidence:** `docs/qa/evidence/qa-same-email-two-managers.png`, `scn-same-email-two-managers.log`.
- **Frequency:** every time.

#### QA-10. Reloading, closing the tab or going back loses the results and the "sent" ticks, without a warning

- **Severity:** minor. **Kind:** usability.
- **Steps:** 1. Drop the sample and press Next: the emails. 2. Tick Mark as sent for Dana and Mike ("2 of 3 lists sent"). 3. Press F5, or close and reopen the tab, or press the browser's Back button.
- **Expected:** a "leave this page?" warning while lists are unsent, or this week's progress kept.
- **Actual:** the page goes straight back to "Find this week's stuck candidates", with no prompt, and the ticks are gone. Back leaves the tool entirely, because the steps add no history entries (in my test it went to a blank page). The "Upload (done, go back)" step returns to the upload screen, and Check can't be reached again without dropping the file again.
- **Evidence:** `docs/qa/evidence/scn-reload-mid-send.log`, `scn-back-button-print-slow.log`, `scn-back-to-upload.log`.
- **Frequency:** every time.

#### QA-11. Invalid day limits (-3 and 1.5) are thrown away on Save without a word

- **Severity:** minor. **Kind:** usability.
- **Steps:** 1. Settings, Hiring stages. 2. Assessment sent, "Stuck after": type -3 and press Tab. 3. Assessment done: type 1.5. 4. Save changes.
- **Expected:** a message next to the field, such as "Use a whole number of days, 0 or more."
- **Actual:** nothing is shown while typing (the browser marks the field invalid, "Value must be greater than or equal to 0.", but doesn't show it). After Save changes: "Using the standard settings. You haven't saved any changes yet." Both fields go back to 7 and 2.
- **Evidence:** `docs/qa/evidence/qa-settings-typed-minus3.png`, `qa-settings-after-save-minus3.png`, `qa-settings-typed-minus3.log`, `qa-settings-negative-decimal.log`.
- **Frequency:** every time.

#### QA-12. Three buttons show no focus ring for keyboard users, and focus is lost after "Skip for now"

- **Severity:** minor. **Kind:** accessibility.
- **Steps:** open `index.html` and press Tab again and again, on each screen.
- **Expected:** every control shows where the focus is.
- **Actual:** "Settings" (in the header of every screen), "Skip for now" and the stages' "Delete" buttons show no ring: no outline and no shadow. All other controls (Save, Choose a file, Change date, the total cards, Copy and open email and others) show a blue ring. After "Skip for now", focus goes back to the page itself, so the next Tab starts from the top.
- **Evidence:** `docs/qa/evidence/qa8-focus-ring.log`, `qa8-focus-ring-all-screens.log`, `qa-focus-settings-button.png`, `qa-focus-skip-for-now.png`.
- **Frequency:** every time (Chrome, with focus emulated so the page counts as active).

#### QA-13. The same candidate can be listed twice in one email

- **Severity:** minor. **Kind:** bug.
- **File:** `qa/files/people-dupes.csv`, rows 19 to 22. Fi Lu, Plumber: "Phone Screen" on 28 Nov and "Offer Sent" on 5 Nov. Gu Po, Plumber: "Offer Sent" with no date, and "New candidate" on 5 Nov.
- **Expected:** one line per person and job, or a card saying they have two records. Other pairs in the same file (Bo Chen, Cy Doe) are merged.
- **Actual:** Mike's email lists Fi Lu under "Follow up on the offer" and again under "Needs a check" ("new status "Phone Screen""). It lists Gu Po under "Review: send the assessment or reject" and again under "Needs a check" ("status date missing"). No card mentions them.
- **Evidence:** `docs/qa/evidence/qa2-people-dupes-mike-email.txt`, `qa2-people-dupes-all-rows.txt`.
- **Frequency:** every time.

#### QA-14. Placeholder values in the Hiring Manager column become managers

- **Severity:** minor. **Kind:** usability.
- **File:** `qa/files/managers-variants.csv`.
- **Expected:** "N/A", "-" and "Unassigned" mean no manager: those rows should come to her, or be flagged.
- **Actual:** each becomes a manager with its own list and asks for an email: "- (no email address yet): 1 stuck", "N/A (no email address yet)", "Unassigned (no email address yet)". "Dana Wu (HR)", "Torres, Mike", "Dana Wu; Mike Torres" and an email address in the column also each become a separate manager. Other spellings can be added, but no card points these out. Different capitals and extra spaces ("mike torres", " Mike Torres ") were matched correctly.
- **Evidence:** `docs/qa/evidence/qa-managers-variants-cli.txt`.
- **Frequency:** every time.

#### QA-15. Skipping setup leaves the sample's details in place as if they were hers

- **Severity:** minor. **Kind:** usability.
- **Steps:** 1. First visit, Skip for now. 2. Open Settings. 3. Run the sample to the Send screen. CLI: run the sample with no `--settings`.
- **Expected:** empty fields with grey hints. Nothing invented in the emails.
- **Actual:** Your details shows "Sample Home Services", "Office Manager" and "office@example.com" as real values. The header says "Sample Home Services". Emails end "Questions about this list? Reply to Office Manager." Advanced shows "Me (the office manager): office@example.com". The CLI says "No manager (sent to you, office@example.com)", and `no-manager.eml` has "From: Office Manager <office@example.com>", "To: office@example.com" and "Hi Office Manager,". The browser's Send screen does say "Your email isn't set yet", so it knows these aren't real.
- **Evidence:** `docs/qa/evidence/qa-skip-setup-placeholders.png`, `qa-skip-setup-defaults.log`, `sample-cli-2026-11-30.txt`, `shot-12-send-screen-printed.pdf`.
- **Frequency:** every time.

#### QA-16. Unknown placeholders in the email wording are sent as typed

- **Severity:** minor. **Kind:** usability.
- **Steps:** 1. Settings, Emails. Subject: `Stuck & waiting #1: 100% {as_of_date} + {unknown_thing} ?x=1`. Opening line: `Hi {manager_first_name} {manager_last_name}, here is the list for {company_name}.` 2. Save changes. 3. Run the sample.
- **Expected:** on Save, a message such as "{manager_last_name} isn't something the tool can fill in."
- **Actual:** saved with no warning. The preview says "Hi Dana {manager_last_name}, here is the list for Sample Home Services." The subject is "Stuck & waiting #1: 100% Thu 17 Dec + {unknown_thing} ?x=1". `{company_name}` works, but I didn't see it listed on the Emails screen. The special characters are encoded correctly in the mailto link.
- **Evidence:** `docs/qa/evidence/scn-email-templates.log`.
- **Frequency:** every time.

#### QA-17. Some common date styles are misread or can't be read

- **Severity:** minor. **Kind:** bug.
- **File:** `qa/files/dates-odd.csv`, as of 30 Nov.
- **Actual:** "12.11.2026" (dots, a day-first style in Europe) is read month first, as 11 Dec: "Needs a check: status date is after Mon 30 Nov". "Thu 12 Nov 2026", the tool's own date style on screen, "can't be read". "46338", an Excel date number in a CSV, "can't be read". Every one goes to "Needs a check", so nothing is lost. 30 other styles, including ISO with times and offsets, US with AM/PM, "Nov 12, 2026" and "12-Nov-2026", were read correctly.
- **Expected:** dots read day first, and the tool's own style read.
- **Evidence:** `docs/qa/evidence/qa-dates-odd-cli.txt`, `qa-dates-odd-rows.txt`.
- **Frequency:** every time.

#### QA-18. The status "On Hold" isn't matched to the "On hold" stage out of the box

- **Severity:** minor. **Kind:** usability.
- **File:** `qa/files/status-variants.csv`.
- **Actual:** the standard "On hold" stage has no status names ("No status names yet. Add the status from your file that means this stage."), so "On Hold" goes to "Needs a check": "The status "On Hold" is new to the tool." Picking a stage once fixes it. Different capitals and spaces ("OFFER SENT", "Offer  Sent") were matched.
- **Expected:** "On Hold" filled in for the On hold stage, like the other stages' names.
- **Evidence:** `docs/qa/evidence/qa-status-variants-cli.txt`, `qa-on-hold-stage-no-names.png`.
- **Frequency:** every time.

#### QA-19. Very large files: the page stops with a general error at 200,000 rows, and the CLI blames the folder

- **Severity:** minor. **Kind:** performance.
- **File:** `out/qa/big/big-200k.csv`, made by `python -I qa/make_files.py`. Not committed, because of its size.
- **Actual:** the page says "Something went wrong while checking the file. The tool hit a problem it didn't expect with "big-200k.csv" and stopped, so nothing is half done." 140,000 rows work. The CLI prints all the totals, then "The results couldn't be saved in "out\qa\cli-big-200k\2026-11-30". Check that the folder can be written to, then try again." The folder was fine. Its Things to know also prints 18,749 row numbers in a single line of 139,667 characters.
- **Expected:** a plain message that the file is too big, and the limit. Long row lists cut short ("and 18,700 more").
- **Evidence:** `docs/qa/evidence/qa-big-200k-browser.png`, `qa-big-200k-cli-head.txt`.
- **Frequency:** every time. A small business won't have 200,000 rows, so this is minor.

#### QA-20. A date picked far from the file is accepted without a second look, and a blank date is ignored without a word

- **Severity:** minor. **Kind:** usability.
- **Steps:** Change date: type 2099-01-01, Use this date, drop the sample. Repeat with 1990-01-01, and with the date left empty.
- **Actual:** with 2099: "Days counted up to Thu 1 Jan 2099 (a date you picked)", rows show "Stuck · 26350 days", 35 are under "consider closing", the subject says "(as of Thu 1 Jan)" with no year, and there is no "old export" note. With 1990: Needs a check 42. Empty: the date box closes and nothing changes, with no message.
- **Expected:** a question when the date is years away from the file's dates. "Pick a date" when it is empty.
- **Evidence:** `docs/qa/evidence/scn-date-2099.log`, `scn-date-2099-notes.log`, `scn-date-1990.log`, `scn-check-filters.log`.
- **Frequency:** every time.

#### QA-21. The CLI uses settings files that the page refuses, without saying so

- **Severity:** minor. **Kind:** bug.
- **Steps (CLI):** `--settings` with a file holding `[1,2,3]`. Then `--settings qa/settings/xss.json`.
- **Actual:** `[1,2,3]` runs on the standard settings with no message. `xss.json` holds "x@y.test?bcc=leak@evil.test", which the page refuses with ""x@y.test?bcc=leak@evil.test" doesn't look like an email address. Check it and try again." The CLI takes it with no message. That address belonged to a manager who isn't in the sample, so no draft used it.
- **Expected:** the same checks and messages as the page.
- **Evidence:** `docs/qa/evidence/qa-cli-settings-and-args.txt`, `shot-08-backup-refused.png`.
- **Frequency:** every time.

#### QA-22. "Consider closing" is described three ways, and its 45 days can't be seen in Settings

- **Severity:** minor. **Kind:** wording.
- **Actual:** the card says "1 candidate has been stuck for more than 45 days." The email heading says "Waiting more than 45 days: consider closing these". The spreadsheet says "Stuck a long time: consider closing". My checker shows the count is days waiting: it first appears at 46 days waiting, when that candidate has been stuck for about 39 days. The 45 doesn't appear anywhere in Settings or Advanced, so she can neither see nor change it.
- **Expected:** one meaning in every place, and the number shown in Settings.
- **Evidence:** `docs/qa/evidence/qa3-excel-dayfirst-cli.txt` (the card), `qa3-excel-dayfirst-dana-email.txt` (the heading), `oracle-calendar.txt`.
- **Frequency:** every time.

#### QA-23. Managers' emails contain the tool's own words

- **Severity:** minor. **Kind:** wording.
- **Actual:** Mike's email says "Fi Lu · Plumber · Phone Screen · new status "Phone Screen"" under "Needs a check". "New status" means something to the tool, not to the manager. The spreadsheet's Next action says "Pick a stage for this status on the Check screen", which only makes sense to her, and appears in the CLI's spreadsheet too, where there is no Check screen.
- **Expected:** for the manager, something like "status not recognised, please check".
- **Evidence:** `docs/qa/evidence/qa2-people-dupes-mike-email.txt`, `qa2-people-dupes-all-rows.txt`.
- **Frequency:** every time.

#### QA-24. The wrong reason is given when the headers aren't on the first row, or the data is on another sheet

- **Severity:** minor. **Kind:** wording.
- **Files:** `qa/files/title-row.csv` (a title line "Discovered candidate export" above the headers) and `qa/files/xl-second-sheet.xlsx` (a note on sheet 1, the data on sheet 2).
- **Actual:** "The file has no Status column. … Columns in the file: Discovered candidate export." and "Columns in the file: This workbook was exported from Discovered.." (two full stops). Both say "Export again from Discovered, with the Status column included." The Status column is there.
- **Expected:** "The column names aren't on the first row", or "The first sheet has no candidates."
- **Evidence:** `docs/qa/evidence/qa-title-row-cli.txt`, `qa-xl-second-sheet-cli.txt`.
- **Frequency:** every time.

#### QA-25. A second "Status" column is reported as "a column it doesn't use"

- **Severity:** minor. **Kind:** wording.
- **File:** `qa/files/cols-two-status.csv`.
- **Actual:** "The tool ignored 1 column it doesn't use: Status. Nothing in it changes who is stuck." The first Status column was used.
- **Expected:** "There are two Status columns. The first one was used."
- **Evidence:** `docs/qa/evidence/qa-cols-two-status-cli.txt`.
- **Frequency:** every time.

#### QA-26. When two files are dropped at once, the second is ignored without a word

- **Severity:** minor. **Kind:** usability.
- **Steps:** drop `samples/discovered-sample.csv` and `qa/files/week2-export.csv` together.
- **Actual:** "47 rows read from discovered-sample.csv". The second file isn't mentioned.
- **Expected:** "Drop one file at a time. Only discovered-sample.csv was read."
- **Evidence:** `docs/qa/evidence/scn-drop-two-files.log`.
- **Frequency:** every time.

#### QA-27. When the browser's storage is full, the page says the settings are both saved and not saved

- **Severity:** minor. **Kind:** wording.
- **Steps:** scenario `qa/scenarios/full-storage.json` (it makes saving fail as if storage were full), then save Settings.
- **Actual:** "Your settings couldn't be saved just now. Please try again, or use "Download a backup" to keep them." On the same screen: "Using your changes, saved in this browser, and the standard settings for everything else."
- **Evidence:** `docs/qa/evidence/scn-full-storage.log`, `qa-full-storage-save.png`.
- **Frequency:** every time.

### Cosmetic

#### QA-28. At phone width, the Save bar covers the field being read

- **Severity:** cosmetic. **Kind:** usability.
- **Steps:** at 360 × 800, open Settings.
- **Actual:** the fixed "Save changes" bar sits over the Company name field until you scroll. No page is wider than the screen at 360 or 768.
- **Evidence:** `docs/qa/evidence/qa-w360-settings-save-bar.png`, `shot-06-w360-check.png`.
- **Frequency:** every time.

#### QA-29. "Every email address is filled in" is shown while an address is being refused

- **Severity:** cosmetic. **Kind:** wording.
- **Actual:** in week 2, the Check screen says "Every email address is filled in." while Lee Park's box shows ""lee.park@acmehome.test?bcc=leak@evil.test" doesn't look like an email address. Check it and try again." The refusal itself is correct.
- **Evidence:** `docs/qa/evidence/qa-week2-email-validation.png`.
- **Frequency:** every time.

#### QA-30. Accented manager names make odd CLI file names

- **Severity:** cosmetic. **Kind:** bug.
- **File:** `qa/files/people-odd.csv`.
- **Actual:** "José Ñúñez" becomes `jos-ez.eml` and `jos-ez.txt`. The email itself shows the name correctly.
- **Evidence:** `docs/qa/evidence/qa-accented-names-cli-files.txt`.
- **Frequency:** every time.

#### QA-31. Small wording slips

- **Severity:** cosmetic. **Kind:** wording.
- (a) CLI given a folder: "The tool couldn't find the file "qa/files"." It found a folder. `docs/qa/evidence/qa-cli-settings-and-args.txt`.
- (b) When the browser blocks storage, the Check screen still says "Saved address" under Dana's email, next to the correct warning "Settings can't be saved on this computer…". `docs/qa/evidence/scn-blocked-storage.log`, `shot-09-blocked-storage.png`.
- (c) Loading `qa/settings/no-stages.json` lists "The score rule needs the stage it uses. Keep that stage, or turn the score rule off under Advanced." twice. `docs/qa/evidence/qa-backup-no-stages.png`.
- (d) In a private window the page says "Saved in this browser on this computer", though the data goes when the window closes. The "How saving works" panel does explain this. `docs/qa/evidence/qa-private-how-saving-works.png`.
- **Frequency:** every time.

## 4. What worked well

- **The rules are exactly right.** My own checker (`qa/oracle.py`) works out the group, days waiting and "stuck from" date from the Settings screens alone. It agreed with the tool on all 3,180 candidate-days from 1 Nov 2026 to 10 Jan 2027, in calendar days and in weekdays only (`docs/qa/evidence/oracle-calendar.txt`, `oracle-working.txt`). "Stuck after 7 days" really means stuck from day 8.
- **Every row is accounted for.** In every file I tried, the totals added up to the rows read, and every row is in the spreadsheet with what happened to it.
- **Time zones don't shift dates.** Chicago, London, Kolkata, UTC−11 and UTC+14 gave identical results, including Excel date-times at 23:59:59 and 00:00:01.
- **Files are read well.** Every encoding, separator and line ending I tried worked, as did quoted line breaks, Excel .xlsx and .xls, and renamed or reordered columns. Non-exports are refused with clear messages that say what to do (`docs/qa/evidence/shot-01-first-open.png` and the C rows above).
- **Safe with hostile data.** HTML and script in names is shown as text on the page, in the report and in the emails. Cells starting with `=` stay text in the spreadsheet (Excel reports no formulas). Email addresses with `?bcc=`, spaces or commas are refused. The mailto link and the .eml headers are encoded correctly (`shot-07-odd-people-send.png`).
- **No network.** Not one request left the computer, in any run, in either browser.
- **Fast.** 5,000 rows in 0.2 s, 50,000 in 1.2 s, and 5,000 on a computer 6 times slower in 1.3 s.
- **Clear words.** The cards say what was found, what the tool did and what to do, in plain English. Problems such as blocked storage get an honest warning, and the tool keeps working (`shot-09-blocked-storage.png`).
- **Settings are careful.** Unsaved changes are caught, going back to the standard settings asks first (`shot-10-reset-confirm.png`), bad backups are refused with reasons (`shot-08-backup-refused.png`), and a new status in the file can be given a stage in one step (`shot-11-new-status.png`).
- **The outputs agree.** The Edge downloads, the Chrome downloads and the CLI files match. The printed report is tidy (`shot-04-printed-report.pdf`).
- **Keyboard and small screens.** The whole path can be done by keyboard. Nothing scrolls sideways at phone width.

## 5. What I could not test, and why

- **A real email app.** I did not open Outlook or any mail app, because the one on this computer is the owner's real account, and the brief says never to send email. I checked the .eml files, the mailto links and the copied text by reading them instead.
- **A real paste from the clipboard.** Pages opened from disk can't read the clipboard, even with permission given, and I didn't want to touch the owner's real clipboard. I recorded what the page wrote to the clipboard instead.
- **An export from the real Discovered.** I only had the sample, so my "Excel" files are the sample re-saved by Excel on this computer (English, India). I couldn't try Excel set to US English, or .xls files from other programs (LibreOffice isn't installed).
- **Screen readers, real phones and touch, Safari and Firefox.** None are on this computer. Phone widths were tested by resizing Chrome.
- **A real print dialog.** Headless Chrome prints straight to PDF.
- **Real waiting.** For the weekend and midnight tests, my tool moved the page's clock forward. I didn't wait three days.
- **The README.** The brief didn't list it among the files I could read, so I didn't open it.

## 6. Notes on the brief

- **Time spent:** about 1 hour by the computer's clock, from 23:45 on Wed 16 Dec to about 00:45 on Thu 17 Dec (US Central). My work ran over two sessions because the first one ran out of room.
- **Scenarios run:** 93 (section 2), plus many repeat runs to confirm each issue.
- **Things I couldn't follow exactly:**
  - The real clock passed midnight while I worked, so "today" was Thu 17 Dec, not Wed 16 Dec. Where it mattered I set the date to 30 Nov, the export day, myself.
  - The brief allows reading the top comment of `tools/browse.js`, and copying it to `qa/` to add steps. To add steps I had to read the rest of the file. I read no other code.
- **Tools I wrote, all under `qa/`:** `qa-browse.js` (`tools/browse.js` plus steps for clock, time zone, drag and drop, tabs, blocked or full storage, clipboard and download spying, Tab walking and PDF), `make_files.py`, `oracle.py`, `run_cli_all.sh`, `excel_save.ps1`, `excel_check.ps1`, `eml_dump.py` and `xlsx_dump.py`.
- **Big files and scratch output** are in `out/qa/`, which git ignores. Only the files this report cites are in `docs/qa/evidence/`. Local folder names in the logs are replaced with `<repo>`.
