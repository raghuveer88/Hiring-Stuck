# Brief: check-v2 (worktree `.worktrees/check-v2`, branch `check-v2`)

> **Where you are:** your folder is `Hiring Stuck Project/.worktrees/check-v2`, a git worktree on branch `check-v2`. The folder two levels up is the **main** folder: never read code from it, edit it, or run git commands there. Work, test and commit only inside your own folder.

This is revision round 1. The tool works. The user reviewed it as the office manager would, and asked for a clearer, better-looking tool that someone who has never seen it can use without help. You are one of three sessions working in parallel. **Your job is the Check screen**: the screen she sees after dropping the file, where she sees the results, gives each manager's email address, and fixes anything flagged before any email goes out.

## Read first
1. `CLAUDE.md`, above all rules 1, 3, 8 and 9.
2. `DEFINITION.md`: the groups table, and decisions 8, 9, 10, 11 and 14.
3. `PLAN.md`: sections 2 and 4.2 (the Result), and **section 8** (this round). Section 8.2 lists the shared pieces you must use.
4. The current screen: `ui/check.js` and `ui/check-actions.js`. `docs/evidence/browser/03-check-sample.png` shows how it looks today.

## You own (and edit nothing else)
`ui/check.js`, `ui/check-tables.js` (a placeholder to fill in), `ui/check-actions.js`, `ui/css/check.css`, `test/ui-check.test.js`, and a new `test/ui-check-tables.test.js`.
If you need a change anywhere else, **stop and ask the user**. That includes `ui/layout.js`, `ui/html.js`, `ui/styles.css`, `ui/app.js`, `ui/store.js`, `src/` and `index.html`. `index.html` already loads your three scripts and your css file.

## Use the shared pieces (do not copy them)
- `uiLayout.resultInfo(record, dates)` and `uiLayout.setAsideInfo(item)` give the words and colour of each result. `uiLayout.resultBadge(info)` draws the badge. The labels are Stuck, Coming up, Needs a check, Fine for now, Closed and **Duplicate**: the screen no longer says "Set aside".
- `uiLayout.savedLine()`: show it after a save, in place of "Saved for next time.".
- `uiHtml.dataTable`, `uiHtml.notice`, `uiHtml.emptyState`, `uiHtml.icon` (new icons: search, users, info, duplicate, flag, ...). The `.action-bar`, `.card`, `.badge-*`, `.chip-*` and `.t` styles are in `ui/styles.css`.
- `ctx.saveFixes({ emails, stages })` saves emails and picked stages, then call `ctx.rerun()`. See `ui/check-actions.js`, which already does this. After the first saved email, `state.backupTip` is true. Show `messages.ui.backupSuggested()` with a button with `data-action="backup-download"` and a close button with `data-action="backup-tip-close"`.
- Hooks you may add in `install()`: `onInput`, `onChange`, `onToggle`, `onKeydown`, `onNewFile` (reset your view when a new file arrives). Keep your view state under `state.checkView`.

## What to build
1. **The head.** One plain line about the file:
   - "47 rows read from discovered-sample.csv"
   - "Days counted up to Mon 30 Nov 2026" with "(today)" or "(a date you picked)"
   - "All 47 rows accounted for"

   The totals check must stay prominent, because Send is locked when it fails.
2. **The six totals become buttons that filter the Candidates table** (`aria-pressed`). Each has an icon and a hover state, and the selected one is marked clearly. Each needs a plain sub-line:
   - Stuck: "on managers' lists"
   - Coming up: "stuck within 7 days"
   - Needs a check: the shared reason, or "see below"
   - Fine for now: "not stuck yet, not emailed"
   - Closed: "hired or rejected"
   - Duplicate: "1 exact copy, 2 older records"
3. **"Who gets which list"**, a card that is always shown, before anything else she must act on.
   - One row per list in `result.lists`:
     - the manager's name
     - what is on their list, as chips: "12 stuck · 5 coming up · 2 need a check"
     - an email box, filled in when the address is known (`list.email`), with a tick. A missing one is highlighted: "No email yet".
   - The No manager list says "You (office@example.com)", plus one line on why: these candidates have no hiring manager in the file, so they come to you.
   - One **Save emails** button. Typed emails are checked; a bad one shows its sentence under the box, and nothing is saved.
   - After saving, show `uiLayout.savedLine()`, then the backup tip.
   - This answers the user's request: "ask for the managers' emails up front, then save them".
4. **"New statuses in this file"**, a small card shown only when `result.unknownStatuses` has entries: a stage picker for each, and a Save button.
5. **"Things to know" becomes grouped cards** (`ui/check-tables.js`). Each card keeps the note's headline and text from the engine (`result.notes`), and shows its rows in a proper table:
   - *Applied for more than one job* (`alsoApplied`): **one block per person**, with each of their applications on its own line. Columns: Row, Job, Hiring manager, Status, Status date, Result. Use `record.alsoApplied`, matching people the same way the engine does (by email, else by name with `normalizeKey`).
   - *Two records for the same job* (`conflicts`): **each pair together**, with the kept record badged "Kept" and the other "Duplicate". Columns: Row, Status, Status date. Add one line saying why one was kept: newer status date, further along, or the later row (see the note text, and `result.setAside` entries with `reason: 'older-record'` and `keptRow`).
   - *Exact copy* (`exactCopy`, `exactCopies`): the kept row and its copy, side by side.
   - *Every other note* (no manager, no status date, unreadable or day-first or future dates, score but status not updated, new status, no email, and so on): a table with Row, Candidate, Job, Hiring manager, Status in the file, Status date (as written in the file when it couldn't be read) and Result. Add Score where the note is about scores.
   - Each card stays short until opened: "Show 5 rows" / "Hide rows".
6. **A Candidates table** below, with every row of the file:
   - Columns: Row, Candidate (name, with the email under it in small grey), Job, Hiring manager, Status in the file, Status date, Result (badge), Next action.
   - Filter chips with counts (All, Stuck, Coming up, Needs a check, Fine for now, Closed, Duplicate), kept in step with the total buttons, and a search box matching name, email, job and manager (use `normalizeKey`).
   - **50 rows per page**, with "Show the next 50" or a pager. Only the visible rows are built, so a 100,000-row file stays fast. Typing in the search box must keep the focus and the caret where they were after a redraw.
   - An empty state when the filter finds nobody.
7. **A sticky action bar** (`.action-bar`) with "Start over" and **"Next: the emails →"**, and a short note.
8. **Words.** Every sentence must say what was found, what the tool did, and what she can do. No jargon: say "row", "column" and "status" as she sees them in Excel and Discovered. Review every string you show.

## Look
- The mockups were only a start, and the user wants it to look good. Use the shared tokens and components for one calm, consistent look: cards with soft shadows, clear headings, coloured badges, plenty of white space.
- Phone width (360 px) must work: no sideways scrolling of the page. Tables scroll inside their box.
- See your screen: `node tools/browse.js my-steps.json --port 9321 --out shots/check`, with steps such as open, file, click, type, waitFor and shot (see the top of `tools/browse.js`). It runs a real headless Chrome with the page opened from disk, so check the result at 1280 and 360 widths. Do **not** use the Playwright browser tool: other sessions need it.

## Done means
- Pure functions for everything you draw (data in, HTML out), tested in `test/ui-check.test.js` and `test/ui-check-tables.test.js` against the real sample (`fixtures/run-sample.js`) and the messy files (`runMessy('two-jobs.csv')` and similar; see `fixtures/messy/`). The tests must cover:
  - the person grouping (Lena Lee, Rosa Lopez, Pia Lee, Eli Kim, Ivan Santos in the sample)
  - the pairs (Tara Reyes rows 24 and 25, Rosa Lopez rows 6 and 48)
  - the copy (row 47 of row 5)
  - the filters and their counts, the search, the pages
  - the empty state
  - escaping
- The CLAUDE.md "done" list: `node --test` summary line, decisions the plan did not cover, and what you could not do or test. Add screenshots from `tools/browse.js` at 1280 and 360.
- The searches in PLAN.md section 6 come back clean, and every file is under about 400 lines (split into `ui/check-tables.js` as needed).
- Commit on your branch with a clear message. Don't merge; main reviews and merges.
