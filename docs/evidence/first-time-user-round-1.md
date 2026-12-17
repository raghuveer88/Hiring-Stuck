# First-time-user test, round 1: the agent's report

Word for word, except that file paths on the user's computer are shortened. Run on 2026-12-16 against the page at commit 86e0e6f (the test tool itself was fixed during the run, in c792514), by a fresh agent that had seen none of the project. It drove headless Chrome through `tools/browse.js` and was not allowed to read the code or the documents. The brief is in [first-time-user-test.md](first-time-user-test.md). What was done about each finding is listed there too.

---

## 1. Verdict
Yes, a first-time office manager could do the Monday job alone. The first time takes about 15 minutes: 1 minute to set up, about 5 to read the Check screen and fix the date, and 5–8 to work through three emails. After that it's about 5–10 minutes a week, because the managers' emails are remembered. The wording is plain and specific, the totals always add up, and every problem is explained with row numbers that match Excel's. Two traps could still send out wrong or unaddressed emails:
- Emails typed on the Check screen are thrown away unless she presses a small "Save emails" button.
- The "old export" warning is easy to skip with the big "Next: the emails" button. If she skips it, every wait goes out 16 days too long (35 stuck instead of 22).

## 2. Findings, most severe first

**1. Typed manager emails are silently ignored (Check screen) – slows, close to blocks.**
- **Trying to:** enter Dana's and Mike's emails, then click "Next: the emails".
- **Expected:** both emails filled in on the Send screen.
- **Saw:** the Send screen shows "No email yet" for both, with an empty To box. There was no warning.
  - Back on Check the typed addresses are still in the boxes, but they were never used.
  - While typing, each filled box still says "No email yet" and the heading still says "2 email addresses are missing."
  - "Save emails" sits under the list, partly hidden behind the sticky "Next: the emails" bar.
- **Screenshots:** 12-emails-typed.png, 12-after-next.png, u1-check.png.
- **Would help:** save the addresses when she clicks Next, or warn her that they aren't saved.

**2. Day counts depend on her reading the amber box (Check, then Send) – slows.**
- **Good:** the warning is accurate: "This file may be an old export. Its latest status change is Mon 30 Nov, 16 days before Wed 16 Dec…"
- **Problems:**
  - "Change date" opens a picker set to today, so she has to type 30 Nov herself.
  - The date goes back to today on every upload.
  - The Send screen just says "Days counted up to Wed 16 Dec 2026", with no reminder that the file is old.
- **Screenshots:** 07-check.png, 08-change-date.png, 17-reopen-send.png.
- **Would help:** a one-click "Count up to Mon 30 Nov" button, and the warning repeated on Send.

**3. A new status has nowhere sensible to go (Check, "New statuses in this file") – slows.**
- **Saw:** "Background Check" can only be put into an existing stage. There is no background-check stage, and no way to add one from this screen.
- **What I did:** guessed "Offer out". Those candidates then showed "Follow up on the offer", which is wrong for a background check.
- **Would help:** an "Add as a new stage…" choice in that dropdown.

**4. False success message (Check) – slows.**
- Pressing "Save stages" with no stage picked still shows "Saved in this browser on this computer."
- **Would help:** say "Pick a stage first" instead.

**5. "Print report" doesn't print (Send, "Keep a record") – slows.**
- **Saw:** it downloads a page and says "The report was saved to your downloads. Open it and print it from there."
- When I clicked it right after "Download spreadsheet", the page said that, but no report file appeared in Downloads. Clicking it on its own later did work.
- **Would help:** label it as a download, and don't confirm a file that may not have arrived.

**6. "Mark as sent" is forgotten (Send) – slows.**
- After closing and reopening the browser and loading the same file, it shows "0 of 3 lists sent". The report doesn't record which lists were sent either.
- If she sends one email and comes back later, she can't tell what's done.

**7. Phone at 360 pixels wide – slows.**
- The Candidates table scrolls sideways inside its own box; only Row, Candidate and Job fit, so Result and Next action are off-screen.
- The "Change date" link breaks mid-word ("Chang / e date").
- Email boxes cut addresses off ("dana.wu@brightpath-hon").
- On Send, tapping a manager jumps down to their email (good), but "Mark as sent" is back up in the cards at the top.
- The page tells her to "Paste it with Ctrl+V", which a phone doesn't have.
- The sticky bottom bar takes about 110 of the 800 pixels.
- **Screenshots:** m2-totals.png, m2-who.png, m1-send-full.png, m3-after-tap-mike.png.

**8. Cosmetic issues**
- **Header before setup:** it says "Sample Home Services" before setup or after "Skip for now", which looks like someone else's tool (01-first-open.png).
- **"Longest wait first":** the email opening says this, but the list is grouped by next action, so Dana's waits run 20, 16, 9, then 19, 15, 12…
- **Her own email:** it begins "Hi Maria Lopez," (managers get "Hi Dana") and ends "Reply to Maria Lopez", so she is told to reply to herself.
- **Electrician card:** dated 30 Nov it says "10 Electrician candidates have no hiring manager. 9 of them are on your own list…" without explaining the 10th. On today's date the same card reads "10 … 10 of them".
- **Settings, "the file":** "Reset to the file" and "standard settings from the settings file" are unclear, because to her "the file" means the Discovered export.
- **Settings, contradictory status lines:** the top line says "Nothing changed yet." while the bottom bar says "Changes not saved yet." at the same moment (c5-unsaved.png).
- **Settings menu:** the left menu keeps "Your details" highlighted while scrolled to Hiring stages (c2-after-save.png).
- **"status not updated":** Things to know says rows were marked "status not updated", a label that appears nowhere else.
- **"Download a backup":** no on-screen confirmation, although the file did arrive.
- **Duplicate wording:** Settings says the tool "can keep the one further along", but the Check screen says "The newer record was kept". For Tara Reyes that kept "New candidate" over "Offer Sent", so she drops off Mike's email. The card does say "Please check them in Discovered."
- **Broken-file screen:** the extra box listing other cases ("…neither a name nor an email column") is reading she doesn't need.

## 3. Worked smoothly
- The first-visit setup card is clear, and the header updates after saving.
- Every total adds up ("All 47 rows accounted for"). Copies, missing dates, scores under "Send Assessment" and missing managers are explained in plain English with correct row numbers.
- After changing the date, the counts I checked were right. Kai Lopez is 20 days; Carla Patel is "stuck from Tue 1 Dec"; 11/12/2026 is read as 12 Nov.
- The Send screen's To, Subject and preview are clear.
  - When copying failed, the page said so in plain words and selected the text for her.
  - "Download draft" made a proper Outlook draft.
  - The progress line reached "All 3 lists sent".
- The downloaded spreadsheet (17 columns) and the report are clear.
- An oddly typed status ("  INTERVIEW   requested ") was recognised. "Background Check" was handled once I picked a stage.
- The broken export screen is clear: it shows the columns found, the names it looked for, and what to do.
- "How saving works" is honest: it says data is lost if browsing history is cleared, and suggests a backup.
- Rule changes: offer chasing at 5 days and a "Phone screen" stage at 3 days (moved into place with the arrows) both took effect and survived a restart.
  - I checked with a 4-row test file of my own, dated as of 7 Dec. A Phone Screen from 3 Dec was stuck at 4 days, and an Offer Sent from 1 Dec was stuck at 6 days.
- Saved details and managers' emails survived closing and reopening the browser.
- On the phone, the page never scrolls sideways.

## 4. What I could not try
- **Real clipboard and email app:** the test browser has neither. The "Open the email" link fills in only To and Subject; the body has to be pasted. I couldn't open the draft in Outlook, the spreadsheet in Excel (I read it with a script), or actually print.
- **Browser pop-ups:** "Reset to the file", and leaving Settings with unsaved changes, both open a browser pop-up the test browser can't read or answer. I don't know their wording.
- **Drag-and-drop:** I used "Choose a file" rather than dragging, and the arrows rather than dragging stages.
- **Excel input:** only the CSV exports were given.
- **Restart test caveat:** in my first test profile, data saved shortly before the test browser was shut down was later lost on restart. The browser's own storage log reported "Corruption: checksum mismatch", and after that nothing new survived a restart in that profile, though it survived reloads. A fresh profile with normal pauses kept everything every time. I believe the test browser being killed caused this, not the tool, but one manual close-and-reopen on her real browser is worth doing.
- **Leftovers outside the project:** my runs left four files in the Downloads folder (a draft, a spreadsheet, a report and a settings backup). Older spreadsheets there were not mine.
- **Project folder:** I wrote one step file (`s05.json`) into it by mistake and moved it to my scratch folder within seconds. Nothing else in the project was touched.
