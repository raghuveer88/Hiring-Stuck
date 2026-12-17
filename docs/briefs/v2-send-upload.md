# Brief: send-upload-v2 (worktree `.worktrees/send-upload-v2`, branch `send-upload-v2`)

> **Where you are:** your folder is `Hiring Stuck Project/.worktrees/send-upload-v2`, a git worktree on branch `send-upload-v2`. The folder two levels up is the **main** folder: never read code from it, edit it, or run git commands there. Work, test and commit only inside your own folder.

This is revision round 1. The tool works. The user reviewed it as the office manager would, and asked for a clearer, better-looking tool that someone who has never seen it can use without help. You are one of three sessions working in parallel. **Your job is the first and last screens:**
- **Upload**: her first impression, and the first-visit setup.
- **"This file can't be used yet"**.
- **Send**: where she opens each manager's email and sends it herself.

## Read first
1. `CLAUDE.md`, above all rules 3, 8 and 9.
2. `DEFINITION.md`: decisions 4, 9, 10, 13, 14 and 15.
3. `PLAN.md`: sections 2, 4.3 (output) and 4.4, and **section 8** (this round). Section 8.2 lists the shared pieces you must use.
4. The current code: `ui/upload.js`, `ui/upload-actions.js`, `ui/send.js`, `ui/send-actions.js`, `ui/clipboard.js`. `docs/evidence/browser/04-send-dana.png` shows how Send looks today.

## You own (and edit nothing else)
`ui/upload.js`, `ui/upload-actions.js`, `ui/send.js`, `ui/send-actions.js`, `ui/clipboard.js`, `ui/css/upload.css`, `ui/css/send.css`, `test/ui-upload.test.js`, `test/ui-send.test.js`, and a new `test/ui-clipboard.test.js` if you need one.
If you need a change anywhere else, **stop and ask the user**. That includes `ui/layout.js` (the header lives there now), `ui/html.js`, `ui/styles.css`, `ui/app.js`, `ui/store.js`, `src/` (the email text itself does not change) and `index.html`.

## Use the shared pieces (do not copy them)
- `uiLayout.savedLine()` after any save. `uiLayout.badge`, `uiHtml.notice`, `uiHtml.emptyState`, `uiHtml.icon` (new icons: help, edit, info, users, clock, ...). The `.card`, `.action-bar`, `.badge-*`, `.chip-*`, `.notice-*` and form styles are in `ui/styles.css`.
- For the first-visit card, `ctx.needsSetup()`, `ctx.saveYourDetails({ name, email, company })` and `ctx.skipSetup()` are wired in `ui/upload-actions.js`. The upload screen already gets `u.setup` (null when the card should not show; otherwise `{ typed, problems: { email }, problem }`) and `u.company`.
- `ctx.saveFixes({ emails: { 'Dana Wu': 'text' } })`, then `ctx.rerun()`, saves an email typed on Send. It is the same call Check uses, so the address is saved for next time either way. A bad email returns `{ emailProblems }` and saves nothing.
- After the first saved email, `state.backupTip` is true. Show `messages.ui.backupSuggested()` with a `data-action="backup-download"` button and a `data-action="backup-tip-close"` button.
- Hooks you may add in `install()`: `onInput`, `onChange`, `onKeydown`, `onNewFile`.

## What to build
### Upload
1. **"Set up once"**, shown on the first visit only (when `u.setup` is not null), above the drop zone.
   - Three boxes: "Your name", "Your email", "Company name".
   - One line on why: managers' emails are signed with your name, and candidates with no hiring manager come to your email.
   - Buttons: **Save** (`data-action="setup-save"`) and **Skip for now** (`data-action="setup-skip"`).
   - The box ids are `setup-name`, `setup-email` and `setup-company`. A bad email shows its sentence under the box.
   - Tell her she can change these later in Settings.
2. The drop zone: big, friendly and obvious, with "Choose a file". It says "CSV or Excel file". It shows while reading: "Reading 47 rows…".
3. The date line, in plain words: "Days are counted up to today, Wed 16 Dec 2026." with a "Change date" link. When she picked a date: "…up to Mon 30 Nov 2026 (a date you picked)".
4. Keep "Your file is read on this computer. Nothing is uploaded." Make the three "how it works" steps more visual, with icons and the step numbers that match the header's step bar.

### "This file can't be used yet"
5. The same content (`fatal.problem`, `detail`, `whatToDo`, the columns found and the names looked for), with the refreshed look and clear buttons: "Try another file" and "Open Settings".

### Send
6. **The list cards** on the left:
   - the manager, the address or "No email yet", and the count chips
   - a clear **Sent** tick
   - a progress line with a small bar: "2 of 3 lists sent"
7. **The "To" line:**
   - If the showing list has no address, "To" becomes an email box with a Save button: "Type Dana's email".
     - Saving uses `ctx.saveFixes`, then `ctx.rerun()`. Show `uiLayout.savedLine()` and keep the list showing.
     - A bad address shows its sentence, and nothing is saved.
   - A known address shows with a small "Change" link that opens the same box.
   - The No manager list goes to her own address. Add a link to Settings, where she can change it.
8. **Buttons with one line of help each:**
   - "Copy and open email": copies the list and opens a new email in your email app; paste it with Ctrl+V.
   - "Copy email".
   - "Download draft": a file Outlook opens as a draft.

   When there's no address, say the email will open without one.
9. **Keep a record**: "Download spreadsheet (all 47 rows)" and "Print report", explained in a few words each.
10. The email preview stays the same email. Only its frame gets the refreshed look.
11. Locked Send (totals don't add up) stays, with the refreshed look.
12. **Words.** Every sentence must say what was found, what the tool did, and what she can do. Review every string you show.

## Look
- The mockups were only a start, and the user wants it to look good. Use the shared tokens and components for one calm, consistent look.
- Phone width (360 px) must work: no sideways scrolling of the page.
- See your screens: `node tools/browse.js my-steps.json --port 9331 --out shots/send` (the steps are at the top of `tools/browse.js`). It runs a real headless Chrome with the page opened from disk, so check 1280 and 360 widths. Use `"do": "eval", "js": "localStorage.clear()"` and `reload` to see the first-visit card again. Do **not** use the Playwright browser tool: other sessions need it.

## Done means
- Pure functions for everything you draw, tested in `test/ui-upload.test.js` and `test/ui-send.test.js` with the real sample (`fixtures/run-sample.js`). The tests must cover:
  - the setup card shown and hidden, with its problems
  - the date line wording
  - the To box when an address is missing and when it is known
  - the progress line, the help lines, the No manager address
  - escaping
- The CLAUDE.md "done" list: `node --test` summary line, decisions the plan did not cover, and what you could not do or test. Add screenshots from `tools/browse.js` at 1280 and 360.
- The searches in PLAN.md section 6 come back clean, and every file is under about 400 lines.
- Commit on your branch with a clear message. Don't merge; main reviews and merges.
