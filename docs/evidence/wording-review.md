# Wording review (revision round 1)

After the three screen sessions were merged, every sentence on every screen was read again, along with the report, the spreadsheet and the command-line output. The test for each sentence: is it short, does it say what the tool found, what it did, and what she can do, and is it true everywhere it appears?

The three sessions had already rewritten their own screens to their briefs. This table lists what changed in the review after the merge, and why. The findings came from my own read-through, a walk through the page as a first-time user, and the fresh agent's test (see [first-time-user-test.md](first-time-user-test.md)).

## Changed

| Where | Before | After | Why |
| --- | --- | --- | --- |
| Note: new status (Check, report, command line) | Pick its stage under "Fix first" and it will be remembered. | Pick its stage under "New statuses in this file" on the Check screen, and it will be remembered. | "Fix first" no longer exists. |
| Note: manager with no email | Add the address under "Fix first" and it will be saved for next time. | Add the address under "Who gets which list" on the Check screen, and it will be saved for next time. | Same. |
| Note: old file | If you exported it on an earlier day, use "Change date" and pick that day, so the day counts are right. | If you exported it on an earlier day, change the date to that day, so the days are counted right. | The button now sits next to the sentence. The command line changes the date with `--as-of`. |
| Old-file note, where it shows | The last card under Things to know | A warning at the top of Check, with a Change date button, and again on Send | With an old file nearly every candidate looks stuck (35 instead of 22), so it must be seen first. |
| Check, Who gets which list | 2 email addresses are missing. | 2 managers' emails are missing. … Your own email isn't set yet: add it in Settings. | It said "Every email address is filled in" while her own was missing. |
| Check, her own row | You (office@example.com) | You · No email yet · Add your email in Settings | An example address can never receive mail, so it counts as not set. |
| Check, under a typed email | No email yet | Not saved yet. Save emails or Next will save it. | The address she was typing still read "No email yet". |
| Check, Save stages with nothing picked | Saved in this browser on this computer. | Pick a stage first, then save. | The success line was false. |
| Check, new status card | (nothing) | If no stage fits, add a new one in Settings, under Hiring stages, and put this status name on it. Open Settings | The test user had no stage that fitted "Background Check", and guessed a wrong one. |
| Note: no manager | 9 of them are on your own list: 6 stuck, 2 coming up, 1 needing a check. | … 1 needing a check; the other 1 is closed or not stuck yet. When all are listed: "All 10 are on your own list: …" | It read "10 have no manager. 10 of them are…", or left one candidate unexplained. |
| Note: score but no status change | They were treated as finished assessments and marked "status not updated". | They were treated as finished assessments, and the manager is asked to update the status in Discovered. | "status not updated" was an internal label that appears nowhere else. |
| Note: more than one job | Every application is kept, with "also applied for" on their lists. | Every application is kept, and each line on their lists says "also applied" with the other jobs. | The emails say "also applied: Plumber". |
| Advanced, matching | Say "also applied for" when someone applied for more than one job | Say "also applied" with the other jobs when someone applied for more than one | Same. |
| Send, Keep a record | Print report · The totals and every problem found. | Download report to print · The totals and every problem found, as a page to print. | The button downloads a page. It doesn't print. |
| Send, after a download | The draft was saved to your downloads. … | The draft is downloading. Open it from your downloads in Outlook, … (the same for the spreadsheet and the report) | The page can't know the file arrived. Chrome holds back a second download that comes right after another. |
| Send, top | (nothing) | The old-file warning, with "Change the date on the Check screen" | The day counts go out in every email. |
| Her own email (No manager list) | … Questions about this list? Reply to Maria Lopez. | No closing line | It asked her to reply to herself. |
| Settings, top line | Using the standard settings from the settings file. Nothing changed yet. | Using the standard settings. You haven't saved any changes yet. | To her, "the file" is the Discovered export. "Nothing changed yet" contradicted "Changes not saved yet" in the bar below. |
| Settings, link | Reset to the file | Go back to the standard settings | Same. |
| Settings, reset question | Go back to the standard settings in the settings file? The changes saved on this computer will be removed. | Go back to the standard settings? The changes saved in this browser will be removed. | Same, and saving is per browser, not per computer. |
| Settings, missing Hired stage | Put it back with "Reset to the file" or load a backup. | Put it back with "Go back to the standard settings" or load a backup. | It names the link as it now reads. |
| Stage tiles | What managers are told | Reason and next action | Both are in the email: the next action heads each group, and the reason is under it. |
| Hiring stages, intro | Each stage says when a candidate is stuck, and what the manager is told. | Each stage says when a candidate is stuck and what to do next. In the manager's email, the next action heads the list and the reason is under it, after "Why:". | It says where each one appears. (Updated when the reason was added to the email.) |
| Report, totals and section | Set aside (copies and older records) · Set aside | Duplicate (exact copies and older records) · Duplicates | The screens say "Duplicate". |
| Spreadsheet, What happened | Set aside: exact copy of row 5 · Set aside: older record, row 48 kept | Duplicate: exact copy of row 5 · Duplicate: older record, row 48 kept | Same. |
| Spreadsheet, notes on a kept row | Row 6 is an older record, set aside | Row 6 is an older record of this one, not counted | Same. |
| Command line, totals | Fine for now 2 counted only · Set aside 3 1 copy, 2 older records | Fine for now 2 not stuck yet, not emailed · Duplicate 3 1 exact copy, 2 older records | It now matches the Check screen. |
| Command line, date | Counting days up to Mon 30 Nov 2026. | Days counted up to Mon 30 Nov 2026. | Same. |
| While reading a file | Reading 47 rows... | Reading 47 rows… | Typography. |

## Changed after the second first-time-user test

The second agent's findings (F1 to F11 in [first-time-user-test.md](first-time-user-test.md)) changed these:

| Where | Before | After | Why |
| --- | --- | --- | --- |
| Check, totals | Stuck: on managers' lists · Coming up: stuck within 7 days | Stuck: on this week's lists · Coming up: stuck in the next 7 days (or "stuck by tomorrow" when the look-ahead is 1 day) | Her own No manager list is counted too. "Within 7 days" read as the past. |
| Check, date box | (nothing under the box) | The box starts at the latest status change in the file, Mon 30 Nov 2026. If you exported it on another day, pick that day. | The file doesn't say when it was exported, so the suggestion can be a day out. |
| Check, stage picker | Offer out | Offer out (Offer Sent, Offer Made) · 7 days | Her file uses Discovered's names, not the tool's. |
| Check, new-status card | Open Settings | Open Hiring stages in Settings | It now goes there, not to the top of Settings. |
| Note: new status | Pick its stage under "New statuses in this file" on the Check screen, and it will be remembered. | Pick its stage under "New statuses in this file", and it will be remembered. | She is already on the Check screen. |
| Settings, Hiring stages intro | Each stage says when a candidate is stuck and what to do next. | … what to do next. "Stuck after 5 days" means stuck from day 6 with no change. | It wasn't clear which day a candidate becomes stuck. |
| Settings, Add a stage | It goes above Hired. Then add the status names from your file that belong to it. | Put it after [stage]. Then add the status names from your file that belong to it, and its next action. Check that the stage before it still has the right next action. | She chooses the place, and is reminded of the stage before it. |
| Settings, save problems | (a stage could be saved with no next action) | The stage "Phone screen" needs a next action: it heads the list in each manager's email. | An empty next action would leave a blank heading in the emails. |
| Settings, top bar | (How saving works appeared only after a save) | How saving works, always shown. After a backup: The backup is downloading. Keep it somewhere safe, such as your Documents folder. To use it later, choose "Load from a file". | Saving was hard to find, and the backup download was silent. |
| Spreadsheet, Next action of a needs-a-check row | The stage's action, such as "Call or text, and resend the booking link" | Check this row in Discovered (or "Pick a stage for this status on the Check screen") | The same words as the Check screen. |
| Command line, totals | on managers' lists · stuck within 7 days | on this week's lists · stuck in the next 7 days | It matches the Check screen. |

## Changed when "further along" became the standard rule

The user changed decision 11 (see PLAN.md 8.6). A record set aside can now be the newer one, so "older record" was no longer always true. The words now say what decided it.

| Where | Before | After | Why |
| --- | --- | --- | --- |
| Check, Candidates table, Duplicate badge | Duplicate · older record, row 48 kept | Duplicate · earlier stage, row 6 kept (or "older record" or "same date and stage", whichever decided it) | Row 48 is the newer record. |
| Check, Duplicate total | 1 exact copy, 2 older records | 1 exact copy, 2 records for the same job | Same. |
| Spreadsheet, What happened | Duplicate: older record, row 48 kept | Duplicate: earlier stage, row 6 kept | Same. |
| Spreadsheet, notes on a kept row | Row 6 is an older record of this one, not counted | Row 48 is a record of this one at an earlier stage, not counted | Same. |
| Report | Duplicate (exact copies and older records) · Older record; row 48 was kept | Duplicate (exact copies, and second records for the same job) · Earlier stage, row 6 kept | Same. |
| Command line | Duplicate 3: 1 exact copy, 2 older records | Duplicate 3: 1 exact copy, 2 records for the same job | Same. |
| Advanced, Matching | The newer record first, "further along" second | "The one further along the hiring stages…" first, and chosen | It is the standard now. |

## Read and kept as they are

- **Upload, Send and the error screen.** These were rewritten by their session and read well: short sentences that say what happens next.
- **The managers' email.** It stays as in the approved mockup. Its opening says "Longest wait first", and that holds within each group. At first the email didn't give the reason a candidate is stuck, by the user's decision. Later the user asked for it: each action heading is now followed by "Why:" and the reason, so the email meets DEFINITION.md's "Done means".
- **"Hi Maria Lopez," in her own email.** It uses her full name, because the standard name "Office Manager" has no first name to use.
- **Two-records note.** It says "The newer record was kept", while Advanced offers "the one further along". Both are true: the setting chooses the rule, the standard rule is the newer record, and the note always names the rule that decided each pair. (Later the user made "further along" the standard, so the note now says "The record further along was kept".)
