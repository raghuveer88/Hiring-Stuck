# Brief: settings-v2 (worktree `.worktrees/settings-v2`, branch `settings-v2`)

> **Where you are:** your folder is `Hiring Stuck Project/.worktrees/settings-v2`, a git worktree on branch `settings-v2`. The folder two levels up is the **main** folder: never read code from it, edit it, or run git commands there. Work, test and commit only inside your own folder.

This is revision round 1. The tool works. The user reviewed it as the office manager would, and asked for a clearer, better-looking tool that someone who has never seen it can use without help. You are one of three sessions working in parallel. **Your job is Settings and Advanced.** The user's own words, about stages:
- "All these statuses and stages should be something the user is able to configure."
- "If a user wants to add a new stage, they should be able to."
- "Make these stages tiles, so the user can put each tile at whatever position they want, top to bottom, like the flow."
- About the "Company's turn / Candidate's turn" box: "I don't see it adding any value."
- About some explanations, like the old-file note: "not user-friendly; I'm not able to comprehend them."

## Read first
1. `CLAUDE.md`, above all rules 1, 3, 8 and 9.
2. `DEFINITION.md`: the stage table, and decisions 1, 3, 5, 7, 11, 12, 13 and 17. **No setting can make a candidate disappear.**
3. `PLAN.md`: sections 2 and 4, and **section 8** (this round). Section 8.1 is the new settings shape, and 8.2 the shared pieces.
4. The current code: `ui/settings.js`, `ui/advanced.js`, `ui/settings-actions.js`, `settings.js`, `src/settings-tools.js` (`checkSettings`, `upgradeSettings`, `newStageKey`). `docs/evidence/browser/06-settings.png` and `07-advanced.png` show how they look today.

## You own (and edit nothing else)
`ui/settings.js`, `ui/stages.js` (a placeholder to fill in), `ui/advanced.js`, `ui/settings-actions.js`, `ui/css/settings.css`, `test/ui-settings.test.js`, and a new `test/ui-stages.test.js`.
If you need a change anywhere else, **stop and ask the user**. That includes `settings.js`, `src/`, `ui/layout.js`, `ui/html.js`, `ui/styles.css`, `ui/app.js`, `ui/store.js` and `index.html` (it already loads `ui/stages.js` and your css file).

## Use the shared pieces (do not copy them)
- `uiLayout.savedLine()` after a save. `uiHtml.notice`, `uiHtml.emptyState`, `uiHtml.icon` (new icons: grip, up, down, plus, trash, edit, help, ...). The `.card`, `.action-bar`, `.badge-*`, `.chip-*`, `.notice-*` and form styles are in `ui/styles.css`.
- `ns.newStageKey(settings)` for a new stage's key. `ns.checkSettings(settings)` runs before every save; show its problems in plain words, as today.
- Hooks you may add in `install()`: `onInput`, `onChange`, `onKeydown`, `onDragStart`, `onDragOver`, `onDrop`, `onDragEnd`. A dropped *file* never reaches you; app.js handles it. Settings still use `onField` today; app.js passes `onChange`/`onInput` to it until you provide your own.

## What to build
### Settings (the screen she uses)
1. **The sections, in this order:**
   - **Your details**: company name, your name, your email. These move here from Advanced "1. Company". Say what each is used for: emails are signed with your name, and the No manager list comes to your email.
   - **Managers**
   - **Hiring stages**
   - **Emails**
   - **Advanced (for setup)**

   There's a side menu for these, as today.
2. **Hiring stages, as tiles** (`ui/stages.js`: pure functions for the tile HTML and for each change). This replaces both "Day limits" and Advanced's "2. Statuses and stages".
   - **One tile per stage**, in order, top to bottom, numbered:
     - a drag handle
     - the stage name, which she can edit
     - "Stuck after [7] days", or "Closed: never stuck" for Hired and Rejected
     - the Discovered status names that belong to it, as chips with × and an "Add a status name" box. A status's other spellings (aliases) are chips too.
     - what managers are told: Reason and Next action
     - ↑ / ↓ buttons and Delete
   - **Reorder** by drag and drop (HTML5 drag events through the hooks) **and** with ↑ / ↓, which also work from the keyboard. Say in one line why order matters: when one person has two records for the same job, the one further along can be kept.
   - **Add a stage** adds a tile, with a key from `newStageKey`, the name typed, a day limit, and empty wording to fill in.
   - **Delete** works only when no status name belongs to the stage. Otherwise the button explains: "Move or remove its status names first."
     - Hired and Rejected can't be deleted or opened: they are needed.
     - Assessment sent and Assessment done can't be deleted while the score rule is on, because the score rule uses them. Say so on the tile.
     - Every stage can be renamed and moved.
   - Chips:
     - Adding a name makes a new status `{ name, aliases: [], stage }`.
     - Removing a status's last spelling removes the status. Its rows will then show under "Needs a check" as a new status, so nothing is lost; say so.
     - The same name can't be in two places; `checkSettings` says so.
   - If a status still has its own reason or next action (`status.reason`), show it on its tile with "Use the stage's wording" to clear it.
   - Under the tiles, keep "Count weekends" and "Consider closing after 45 days", in plain words.
   - The "Company's turn / Candidate's turn" box is gone.
3. **Managers** and **Emails**: the same content, with the refreshed look, and every explanation in plain words.
4. After saving, show `uiLayout.savedLine()` (it says where settings are saved, with "How saving works"). "Download a backup", "Load from a file" and "Reset to the file" stay. The leave-without-saving question stays.

### Advanced (for whoever sets it up)
5. Only what's left:
   1. Reading the file (column names, date order)
   2. Matching people and records
   3. Special rules
   4. Candidates with no hiring manager
   5. Always on

   Rewrite every explanation as one plain sentence. For example, the old-file note becomes **"Warn me when the file looks old: when nothing in it changed in the last [3] days."**

## Look
- The mockups were only a start, and the user wants it to look good. Use the shared tokens and components for one calm, consistent look. The tiles should feel like a clear flow from top to bottom.
- Phone width (360 px) must work: tiles stack, nothing scrolls sideways.
- See your screens: `node tools/browse.js my-steps.json --port 9341 --out shots/settings` (the steps, including `drag`, are at the top of `tools/browse.js`). It runs a real headless Chrome with the page opened from disk, so check 1280 and 360 widths. Do **not** use the Playwright browser tool: other sessions need it.

## Done means
- Pure functions for every tile change, tested in `test/ui-stages.test.js`:
  - add, rename, move up and down, move by drag to a position
  - delete allowed and refused (with its reason)
  - add and remove chips
  - clearing a status's own wording
  - a settings check after each change
- Also tested: the new stage works in a real run. Add a stage "Phone screen" (3 days) with the status "Phone Screen", then run rows through `fixtures/run-sample.js` (`runRowsWith`): the record is stuck after 3 days, with the tile's reason and next action. And reordering changes which record is "further along" when the setting `matching.conflictKeep` is `'furtherAlong'`.
- `test/ui-settings.test.js` is updated for the new sections. Any test that checked the removed "Statuses and stages" table moves to `test/ui-stages.test.js`.
- The CLAUDE.md "done" list: `node --test` summary line, decisions the plan did not cover, and what you could not do or test. Add screenshots from `tools/browse.js` at 1280 and 360.
- The searches in PLAN.md section 6 come back clean, and every file is under about 400 lines (split into `ui/stages.js` as needed).
- Commit on your branch with a clear message. Don't merge; main reviews and merges.
