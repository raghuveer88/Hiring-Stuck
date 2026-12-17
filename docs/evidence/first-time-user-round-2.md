# First-time-user test, round 2: the agent's report

Word for word, except that file paths on the user's computer are shortened. Run on 2026-12-16 against the page at commit 51d71af, after the round-1 fixes, by a new agent that had seen none of the project. Its brief and limits were the same as round 1: see [first-time-user-test.md](first-time-user-test.md), which also lists what was done about each finding. The screenshots stayed in its scratch folder and are not in the repository.

---

## 1. Verdict

Yes, a first-time office manager could do the Monday job alone. On the first run, expect about 10 to 15 minutes: the one-time setup, typing the two manager emails, spotting the "old export" warning and changing the date, then copying or downloading three emails. Later weeks should take about 5 minutes, because the details, emails and stages are remembered across browser restarts (I checked this with `--profile`). Nothing stopped me outright. The real risks are quieter:
- **The date:** the tool suggests a date that isn't always the export day, and the warning keeps showing after I picked one on purpose.
- **Unknown statuses:** the tool's stage names don't match Discovered's wording.
- **Adding a stage:** it is slow, and the stage before it is left with a next action that is now wrong.
- **No record of sending:** the "Mark as sent" ticks are lost when the page is closed.

All screenshots are in its scratch folder (subfolders `shots\`, `run2\`, `phone\`, `shots-b\`, `shots-throwaway\`).

## 2. Findings, most severe first

**F1. The suggested date isn't always the export day, and the warning stays after I chose one. (Slows)**
- **Where:** Check screen, then the Send screen.
- **What I wanted:** to count days to the day I exported the file.
- **What happened:** the warning itself is good: "This file may be an old export. Its latest status change is Mon 30 Nov, 16 days before Wed 16 Dec. If you exported it on an earlier day, change the date to that day…". "Change date" opens a picker pre-filled with the latest status date.
  - Week 1: that was 30 Nov, which happened to be right.
  - Week 2 (unknown-status.csv): it was 29-11-2026, a Sunday, not my Monday export day. If I had just pressed "Use this date", all counts would have been a day off.
  - After I picked Mon 7 Dec on purpose, the same yellow warning stayed on the Check and Send screens ("…8 days before Mon 7 Dec. If you exported it on an earlier day…"). It made me doubt a date I had chosen deliberately.
- **Screenshots:** shots\05-change-date-open.png, shots\24-back-to-check.png, shots\29-week2-send.png.
- **What would help:** say the pre-filled date is the latest status change, not necessarily the export day, and soften or hide the warning once I have picked a date.

**F2. Matching a new status ("Background Check") meant guessing between stage names that aren't Discovered's. (Slows)**
- **Where:** Check screen, "New statuses in this file".
- **What happened:** the dropdown lists "New application, Assessment sent, Assessment done, Interview invited, Interview booked, Offer out, On hold, Hired, Rejected or withdrawn".
  - My file says "New candidate", "Send Assessment", "Interview Requested", "Offer Sent" and so on, so I had to translate each one.
  - The dropdown doesn't show the "stuck after" days or which Discovered statuses each stage already covers.
  - None of them fit a background check. The page says "add a new one in Settings", but "Open Settings" opens at the top (Your details), not at Hiring stages.
  - The Things-to-know card also says "Pick its stage … on the Check screen" while I'm already on it.
- **Credit:** adding the stage in Settings and pressing "Back to the steps" re-sorted my loaded file straight away, with my chosen date kept (shots\24-back-to-check.png).
- **Screenshots:** shots\18-unknown-status.png, shots\20-settings-from-check.png.
- **What would help:** show the Discovered status names and the days next to each option, and make "Open Settings" go straight to Hiring stages.

**F3. Adding "Phone screen" in the right place was slow, and it left the stage before it with a wrong next action. (Slows)**
- **Where:** Settings, Hiring stages.
- **What happened:**
  - A new stage "goes above Hired", which put it at position 9. I needed 7 up-arrow clicks to get it between New application and Assessment sent.
  - New application's next action still reads "Review: send the assessment or reject". With a phone screen in between, that is now the wrong instruction to managers, and nothing pointed it out.
  - It also let me save a stage with no status names and an empty reason and next action. The only sign was a small line, "Fill these in…", and the page still showed "Saved in this browser on this computer."
- **Credit:** the 5-day offer rule and the 3-day phone screen rule did stick across a restart, and they took effect on a test file.
- **Screenshots:** shots\35-save-phone-no-reason.png, shots\37-phone-saved.png.
- **What would help:** let me choose where a new stage goes, and remind me to check the next action of the stage before it.

**F4. "Keep a record" doesn't record what was sent. (Slows)**
- **Where:** Send screen.
- **What happened:**
  - The "Mark as sent" ticks survive moving between screens.
  - They are gone after a reload or closing the browser, with no warning before leaving. "Start over" also clears them without asking.
  - The printed report's "Lists" table has a "Sent to" column, but it only shows the address, not whether I sent it. I downloaded it after ticking all three.
- **Screenshot:** run2\17-after-reload.png.
- **What would help:** put the sent ticks, with the date, in the report and spreadsheet, or warn before closing.

**F5. The spreadsheet doesn't quite match "Every row and what happened to it". (Slows)**
- **Where:** the downloaded `Stuck candidates 2026-11-30 (all rows).xlsx`.
- **What happened:**
  - Duplicate rows 6, 25 and 47 have the Email, Hiring manager and Score cells blank, though the file has them.
  - For Needs-a-check rows, the spreadsheet's Next action is the stage action (row 3: "Call or text, and resend the booking link"). The screen says "Check this row in Discovered".
- **What would help:** copy each row's original values in full, and use the same next action as the screen.

**F6. Phone at 360 pixels wide: readable, but a few things are hard. (Slows)**
- **Screens:** phone\41-phone-check-top.png, 45-phone-who-gets.png, 47-phone-table.png, 50-phone-send-buttons.png.
- **What happened:**
  - The header with the steps and the Settings button takes about 180px, and the sticky bottom bar about 65px more.
  - The manager email boxes cut the address off ("dana.wu@brightpath-hor…"), so I couldn't check it.
  - The Candidates table needs sideways scrolling with no hint. The Result column ("Stuck · 20 days") is off-screen.
  - On the Send screen, choosing a manager jumps down to the email. "Mark as sent" is far above it, so you scroll back up after each email.
  - The button help says "Paste it with Ctrl+V" and "A file Outlook opens as a draft", which don't fit a phone.
- **What would help:** stack the table rows as cards, let the email boxes wrap, and put "Mark as sent" next to the send buttons.

**F7. If setup is skipped, emails go out signed with a placeholder. (Slows, only if she skips setup)**
- **Where:** Send preview, after "Skip for now".
- **What happened:** the email ends "Questions about this list? Reply to Office Manager." and the no-manager email opens "Hi Office Manager,". The Check screen does warn "Your own email isn't set yet", but says nothing about the name.
- **What would help:** warn about the missing name too, or ask for it before Send.

**F8. "Longest wait first" isn't literally true. (Cosmetic)**
- **Where:** email preview, opening line.
- **What happened:** the list is grouped by action. In Dana's email, Ana Patel (9 days) comes before Pia Patel (19 days).
- **Screenshot:** shots\09-send-screen.png.
- **What would help:** say "grouped by what to do, longest wait first in each group".

**F9. It isn't clear when "Stuck after 5 days" starts. (Cosmetic)**
- **Where:** Settings, and the "Coming up" dates.
- **What happened:** an offer sent Sat 12 Dec shows "stuck from Fri 18 Dec". I expected 17 Dec, since my boss said "chase after 5 days". Assessment done ("after 2 days") behaves the same way: stuck on day 3.
- **What would help:** one line explaining it, for example "stuck from day 6".

**F10. Saving is trustworthy but hard to discover. (Cosmetic)**
- **What happened:**
  - The "How saving works" link only appears right after pressing Save. Its text is clear: "stay saved after you close the page or the browser… lost if you clear your browsing history, use a private window, or switch to another browser". When opened, it covers part of the Managers table (shots\34-how-saving-works.png).
  - After reopening, the home page gives no sign that saved settings were loaded, apart from the company name in the header.
  - "Download a backup" in Settings downloads silently. The other downloads show "…is downloading" messages.

**F11. Small wording and consistency points. (Cosmetic)**
- Before setup, the header shows "Sample Home Services", which looks like someone else's company (shots\01-first-open.png).
- The "Stuck 22 on managers' lists" tile includes the 6 on my own list.
- "Coming up this week" includes someone stuck 7 days later.
- "stuck within 7 days" can be read as "became stuck in the last 7 days".
- My own email opens "Hi Maria Lopez," while others get a first name ("Hi Dana,").
- "Tara Smith … Send Assessment, has a score" sits next to "Send Assessment · score 72" for the others.
- "…the other 1 is closed or not stuck yet" doesn't say which candidate.
- In the normal window, the sticky bottom bar covers the "Save emails" button until you scroll past it (shots\08-emails-remembered.png).

## 3. Worked smoothly
- The first-time setup card was clear, and its result showed straight away in the header.
- The old-export warning exists and is worded plainly. Its date picker was correct for week 1.
- "All 47 rows accounted for", and the totals add up (22+11+5+2+4+3=47). Clicking a total filters the table and scrolls to it.
- The manager emails were typed once and remembered next time. "Next" with missing emails still works and lets me type the address on the Send screen.
- The Things-to-know cards are plain English and give row numbers that match Excel. The duplicate records are explained ("Row 24 was kept because its status date is newer").
- The messy status "  INTERVIEW   requested " was recognised. Excel files load.
- The broken file screen is excellent: "The file has no Status column", the columns found, the names it looked for, and two clear next steps.
- When copying failed, the fallback was clear: "The browser didn't let the tool copy the email. It is selected for you: press Ctrl+C…" with an "Open the email" link. The .eml draft has the right From, To and Subject.
- Settings (details, emails, both new stages, the 5-day offer rule) survived closing and reopening the browser.

## 4. What I could not try
- Real clipboard copy and opening the mail app: headless Chrome blocks both.
- Opening the .eml in Outlook, the .xlsx in Excel, or printing the report: I read the files' contents instead.
- Real drag-and-drop of a file or of stages: I used the file chooser and the arrow buttons.
- Touch gestures on the phone layout.
- How the email shows a stage with an empty next action: I filled it in before testing.
- Two real weeks with the actual date changing: I only changed the "count up to" date.
- To test the Phone Screen rule I made a small CSV of my own, `myfiles\phone-screen-test.csv` in its scratch folder, because no export provided had that status.
