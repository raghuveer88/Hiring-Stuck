# QA triage: what happened to each issue

The QA report ([qa-report.md](qa-report.md)) found 31 issues: 6 major, 21 minor and 4 cosmetic. This page says what was done about each one, in which commit, and where the proof is.

- **30 issues are fixed.** For QA-1, QA-2 and QA-4 the fix changed a rule, so the owner chose the fix first. For five others (QA-6, QA-8, QA-15, QA-17, QA-22) the owner asked me to choose; those choices are in the "Decision" column, and each is recorded in [DEFINITION.md](../../DEFINITION.md) or [PLAN.md](../../PLAN.md) section 9.
- **One part of one issue is a known limit:** QA-31d, the private window.
- **Proof** is a test in `test/` (run `node --test`), a re-run of the tester's own scenario on the fixed build in [after/](after/), or both. Paths in the logs are written as `<repo>`.

## Major

| Issue | Outcome | What changed | Decision | Commit | Proof |
|---|---|---|---|---|---|
| QA-1. Someone who applies again is hidden behind an old Hired or Rejected record | Fixed | A closed record no longer hides a newer open application for the same job. The open one is kept, and its card says why: "it is newer and still open: the other one had already closed." | Owner: "Newer open record wins". DEFINITION decision 11 | 684ef76, b1f5241 | `test/records.test.js`, `test/ui-check-tables.test.js`; [cli-reapplied.txt](after/cli-reapplied.txt), [browser-browser-reapplied.log](after/browser-browser-reapplied.log) |
| QA-2. Dates Excel saved day first are partly misread | Fixed | The Upload screen asks "Dates in my file are written: Month first / Day first". Month first is the default, and her choice is remembered. When a file plainly writes dates the other way, Check asks at the top, with one button to switch. Nothing switches by itself. Dates that only fit month first are flagged, not guessed. The CLI has `--date-order`. | Owner: "Upload choice + a warning". DEFINITION decision 12 | 684ef76, b1f5241 | `test/dates.test.js`, `test/ui-upload.test.js`, `test/ui-check.test.js`, `test/cli.test.js`; [cli-dates-odd.txt](after/cli-dates-odd.txt) |
| QA-3. A page left open overnight counts to the old day | Fixed | "Today" is worked out again for every new file unless she picked a date. The date line says "(today)" or "(a date you picked)". | | b1f5241 | `test/ui-check.test.js`; [browser-friday-to-monday.log](after/browser-friday-to-monday.log), [browser-midnight.log](after/browser-midnight.log) |
| QA-4. Two people who share an email, or share a name with no email, are merged | Fixed | Different names on one email are different people. Rows with no email are set aside only when they are exact copies. Records the tool can't compare are kept side by side, and a card names them. | Owner: "Keep both, flagged". DEFINITION decisions 7 and 8 | 684ef76 | `test/records.test.js`, `test/messages.test.js`; [cli-people-dupes.txt](after/cli-people-dupes.txt), [browser-browser-people-dupes.log](after/browser-browser-people-dupes.log) |
| QA-5. Saving Settings in one tab wipes the emails saved in another | Fixed | A save adds this tab's changes on top of what is saved now, one manager at a time. The other tab picks up the save. | | 6f860ee | `test/ui-store.test.js`; [browser-two-tabs.log](after/browser-two-tabs.log) |
| QA-6. With "Needs a check" turned off for emails, those candidates reach nobody | Fixed | "Needs a check" is always in the emails. Settings shows it as a fixed line, not a box. With "Coming up" left out, every count on Check and Send matches what is in the email. | Mine: a candidate the tool couldn't place must reach someone | ab1fae1, 6f860ee | `test/email.test.js`, `test/ui-send.test.js`, `test/ui-check.test.js`; [browser-emails-without-checks.log](after/browser-emails-without-checks.log) |

## Minor

| Issue | Outcome | What changed | Decision | Commit | Proof |
|---|---|---|---|---|---|
| QA-7. An export with no Status Date column is accepted | Fixed | The file is refused with a message that names the missing column. | Mine: without it, every count would be wrong | 684ef76 | `test/columns.test.js`; [cli-cols-no-date.txt](after/cli-cols-no-date.txt) |
| QA-8. CLI: a second run leaves old drafts next to new ones | Fixed | The CLI names the drafts left from an earlier run. | Mine: it lists them but never deletes her files | b1f5241 | `test/cli.test.js`; [cli-same-folder-twice.txt](after/cli-same-folder-twice.txt) |
| QA-9. One email address can be given to two managers | Fixed | This is refused before saving, on every screen and in the CLI, with both names in the message. | | 6f860ee | `test/settings-tools.test.js` |
| QA-10. Reload, close or Back loses the results without a warning | Fixed | Back and Forward move between the steps. Closing or reloading asked first while lists were unsent. Changed in revision 2: the ticks are now kept, so it asks only when the browser can't keep them ([revision-2-feedback.md](../revision-2-feedback.md)). Check and Send can be opened again from the step bar. | | 6f860ee | `test/ui-layout.test.js`, `test/ui-send.test.js`; [browser-emails-without-checks.log](after/browser-emails-without-checks.log) (last line: the leave prompt) |
| QA-11. Day limits of -3 or 1.5 are thrown away on Save | Fixed | Every day box must hold a whole number. A bad one is named before saving. | | ab1fae1, dd09739 | `test/settings-tools.test.js`, `test/ui-settings.test.js` |
| QA-12. Three buttons show no focus ring; focus is lost after "Skip for now" | Fixed | The focus ring is back. After "Skip for now", focus moves to "Choose a file". | | 75dae81 | Checked by keyboard in Chrome (style only, no unit test) |
| QA-13. The same candidate can be listed twice in one email | Fixed | When two records can't be compared (no email, no date, or a status the tool doesn't know), both stay on the list so nothing is hidden. A card names them and says why. | | 684ef76, b1f5241 | `test/records.test.js`, `test/ui-check-tables.test.js`; [cli-people-dupes.txt](after/cli-people-dupes.txt) |
| QA-14. "N/A", "-" or "Unassigned" become managers | Fixed | These mean no manager, so those rows come to her, and a card says so. | | 684ef76 | `test/engine.test.js`; [cli-managers-variants.txt](after/cli-managers-variants.txt) |
| QA-15. Skipping setup leaves the sample's details in place | Fixed | Her details start blank, with grey hints. Emails sign off without a name until she adds hers. | Mine: nothing invented goes into an email | ab1fae1 | `test/email.test.js`, `test/cli.test.js` |
| QA-16. Unknown {placeholders} in the email wording are sent as typed | Fixed | They are named before saving. | | ab1fae1 | `test/settings-tools.test.js` |
| QA-17. Some date styles are misread or can't be read | Fixed | "Thu 12 Nov 2026" and Excel day numbers are read. Dates with dots or dashes follow the Upload choice. | Mine: dots and dashes follow the date order | 684ef76 | `test/dates.test.js`; [cli-dates-odd.txt](after/cli-dates-odd.txt) |
| QA-18. "On Hold" doesn't match the "On hold" stage | Fixed | "On Hold" and "Paused" belong to On hold in the standard settings. | | ab1fae1 | `test/ui-stages.test.js` |
| QA-19. 200,000 rows: the page stops, and the CLI blames the folder | Fixed | Check works at 200,000 rows. Long row lists stop at 25 ("and 1,578 more"). The spreadsheet is compressed: at 100,000 rows it is 25 MB, made in 6.7 s, where it was 76 MB in 12 s. If the spreadsheet still can't be made, Send says so and keeps the results, and the CLI no longer blames the folder. | | 684ef76, b1f5241 | `test/messages.test.js`; [cli-big-200k.txt](after/cli-big-200k.txt); the page checked by hand at 200,000 rows (the file is too big to commit) |
| QA-20. A far-off date is accepted without a second look; a blank date is ignored | Fixed | If the date is more than a year after the file, Check asks "Is Thu 1 Jan 2099 the date you meant?". An empty date box says so and stays open. | | b1f5241 | `test/ui-check.test.js`, `test/ui-upload.test.js`; [browser-date-2099-question.log](after/browser-date-2099-question.log) |
| QA-21. The CLI uses settings files the page refuses | Fixed | The same checks run everywhere. A JSON file that isn't a settings backup is refused. | | ab1fae1, b1f5241 | `test/cli.test.js`; [cli-settings-not-a-backup.txt](after/cli-settings-not-a-backup.txt) |
| QA-22. "Consider closing" is described three ways; its 45 days can't be seen | Fixed | One wording everywhere: "waiting more than 45 days since the status last changed". The 45 days are shown, and can be changed, as "Suggest closing" under Hiring stages. | Mine: the wording | 684ef76, ab1fae1 | `test/ui-stages.test.js`, `test/messages.test.js` |
| QA-23. Managers' emails contain the tool's own words | Fixed | The manager's email says "status not recognized". The spreadsheet, which the CLI also makes, says "Add this status to a hiring stage in Settings". | | 684ef76 | `test/classify.test.js`, `test/messages.test.js` |
| QA-24. The wrong reason when the headers aren't on row 1, or the data is on another sheet | Fixed | Each case gets its own message: a title above the column names (with the row it was found on), or the sheet that holds the candidates. | Mine: the tool names the sheet, but doesn't pick it by itself | 684ef76, b1f5241 | `test/engine.test.js`, `test/xlsx-reader.test.js`; [cli-title-row.txt](after/cli-title-row.txt), [cli-xl-second-sheet.txt](after/cli-xl-second-sheet.txt) |
| QA-25. A second "Status" column is called "a column it doesn't use" | Fixed | It is named as a second column with the same name. The first one is used. | | 684ef76 | `test/columns.test.js`; [cli-cols-two-status.txt](after/cli-cols-two-status.txt) |
| QA-26. When two files are dropped, the second is ignored without a word | Fixed | A line says only the first file was read. | | b1f5241 | `test/ui-check.test.js`; [browser-drop-two-files.log](after/browser-drop-two-files.log) |
| QA-27. With storage full, the page says the settings are saved and not saved | Fixed | It now says "Using your changes until this page is closed. They aren't saved in this browser." | | ab1fae1 | `test/ui-settings.test.js`; [browser-full-storage.log](after/browser-full-storage.log) |

## Cosmetic

| Issue | Outcome | What changed | Commit | Proof |
|---|---|---|---|---|
| QA-28. At phone width the Save bar covers the field | Fixed | A box she taps or tabs to scrolls clear of the bar, and the bar is shorter. | 75dae81 | Checked in Chrome at 360 px wide (style only) |
| QA-29. "Every email address is filled in" while an address is refused | Fixed | It says an address needs fixing. | 75dae81 | `test/ui-check.test.js` |
| QA-30. Accented manager names make odd CLI file names | Fixed | Accents are dropped from file names, so José gets `jose.eml`. | b1f5241 | `test/cli.test.js` |
| QA-31a. CLI given a folder says it couldn't find the file | Fixed | It says that a folder was given, not a file. | b1f5241 | `test/cli.test.js`; [cli-folder.txt](after/cli-folder.txt) |
| QA-31b. "Saved address" shown while saving is blocked | Fixed | It reads "Address in use for now, not saved". | 75dae81 | `test/ui-check.test.js`; [browser-blocked-storage.log](after/browser-blocked-storage.log) |
| QA-31c. A settings problem is listed twice | Fixed | Each problem is listed once. | ab1fae1 | `test/settings-tools.test.js` |
| QA-31d. A private window says "Saved in this browser" | Known limit | A page can't reliably tell that it is in a private window. The "How saving works" panel already explains that a private window forgets everything when it closes. | | |

## Found while doing this

- **The QA test files lost their line endings in git.** The tester's files have Windows line endings, but git stored them with plain ones, so a fresh copy wasn't byte for byte what was tested. `qa/files/**` is now kept byte for byte in `.gitattributes`, and the 41 files were restored from the tester's copies. The CLI gives the same output for all 49 files either way.
- **The CLI at 200,000 rows** takes about 27 seconds and makes a 50 MB spreadsheet.
- **The browser's leave prompt** shows only after she has clicked something on the page. That is a browser rule, so a headless run logs it as "blocked".
