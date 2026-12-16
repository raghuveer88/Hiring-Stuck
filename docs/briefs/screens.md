# Brief: screens (worktree `.worktrees/screens`, branch `screens`)

> **Where you are:** your folder is `Hiring Stuck Project/.worktrees/screens`, a git worktree on branch `screens`. The folder two levels up is the **main** folder: never read code from it, edit it, or run git commands there. Work, test and commit only inside your own folder.

You are one of five Claude Code sessions building the stuck candidates tool in parallel. Your job is **the page the office manager uses**: she opens `index.html` from her computer, drops the file, checks, and sends. She is not technical. Every word on screen must make sense to her.

## Read first
1. `CLAUDE.md`: above all rules 3, 4, 8 and 9: file:// with no modules, no network, no silent failures, plain English.
2. `DEFINITION.md`: the checklist, and decisions 4, 8, 9, 10, 14, 15, 17.
3. `PLAN.md`: sections 2 and 4.4, plus the Result shape in 4.2. When the screen compares text she types, for example a manager name or a status picked under "Fix first", use `normalizeKey` from `src/normalize.js` (PLAN rule 9).
4. **The mockups are the spec:**
   - `docs/mockups/png/*.png` shows what each screen looks like.
   - `docs/mockups/rendered/*.html` is the same screens as static HTML with the exact inline styles (colors, sizes, radii, spacing). Copy the values into `ui/styles.css` as CSS variables and classes.
   - The screens are: 01 Upload, 02 file can't be used, 03 Check, 04 Send, 06 Settings, 07 Advanced. 05 is the email, owned by `output`.
   - The originals are `docs/mockups/0*.html` (open them in a browser).
5. `fixtures/result-sample.js` gives `StuckTool.fixtures.resultSample` (the sample at Mon 30 Nov 2026) and `fatalSample` (no Status column). Build every screen against these. The engine and the email builder are being written in parallel.

## You own (and edit nothing else)
- In `index.html`: the `#app` body and the UI script block at the bottom. The head and the engine script block are shared.
- `ui/*.js` (for example `ui/app.js`, `ui/upload.js`, `ui/check.js`, `ui/send.js`, `ui/settings.js`, `ui/store.js`), plus `ui/styles.css`.
- `test/ui-*.test.js`: tests for the UI logic you can run in Node. Keep the view logic, such as building the "Things to know" rows or the counts text, in pure functions that take a Result and return data or HTML strings, so Node can test them.

If you need a change in a shared file, **stop and ask the user**.

## Rules for this page
- **Opened straight from disk.**
  - No `import`, no `type="module"`, no `fetch` of local files, no Web Workers. Chrome blocks them on file://.
  - Read the dropped file with `FileReader` or `file.arrayBuffer()`.
  - Fonts come from `assets/fonts/inter-latin-var.woff2`, with one `@font-face` for weights 400 to 700.
- **Until the merge, fall back to the fixtures.** The engine functions (`StuckTool.readFile`, `mapColumns`, `run`, `buildEmail`, `toEml`, `mailtoLink`, `buildSpreadsheet` and `buildReport`) don't exist in your worktree yet.
  - When they are missing, use a "preview mode": dropping any file shows `resultSample`, a file named `*nostatus*` shows `fatalSample`, and a visible banner says "Preview: showing sample results".
  - Remove the fallback after the merge. Keep it in one small function so that is easy.
- **Settings:**
  - `localStorage` key `stuckTool.settings.v1` holds only the overrides. Combine them with `StuckTool.mergeSettings(defaultSettings, overrides)`.
  - Run `checkSettings` before saving, and show its problems in plain words.
  - Offer "Download a backup", "Load from a file" and "Reset to the file".
  - The emails entered on the Check screen's "Fix first" save into `managers`. Unknown statuses picked there save into `statuses`.
  - If `localStorage` is unavailable, say so in plain words. Never fail silently.
- **Date:** default to `todayIso()` (or local today, until the merge), with "Change date". Show the date used on every screen, as in the mockup.
- **Send:**
  - It is locked, with a plain message, when `totals.balanced` is false.
  - "Copy and open email" puts the email on the clipboard (HTML plus text through `ClipboardItem`, falling back to text, then to selecting the text) and then opens `mailtoLink`.
  - "Download draft" saves the `.eml`. The "Sent" tick is just her own checklist.
  - "Download spreadsheet" and "Print report" use the output builders.
- **Errors:** wrap the whole run. Anything unexpected shows the "This file can't be used yet" style screen with a plain sentence, and never a stack trace. Log details to the console for whoever sets the tool up.
- **Speed:** a 100,000-row file must not freeze the page without feedback. Show "Reading 100,000 rows..." before the work starts (yield one frame with `setTimeout`).
- If you think a layout or flow change would work better than the mockup, **ask the user first**, with the reason.

## Build, in this order
1. The shell and header with step tabs, `styles.css` from the mockup values, and the Upload screen (drop zone, "Choose a file", the date line, "Change date").
2. The upload error screen (from `fatal`).
3. The Check screen: the six count tiles, the "All 47 rows accounted for" badge, Fix first (manager emails, unknown statuses), Things to know with Show/Hide rows tables, Start over, and Show the emails.
4. The Send screen: a list of managers with counts and a "Sent" tick, the email preview, the three buttons, and Keep a record.
5. Settings and Advanced settings.

## Done means
- `node --test` passes. Paste the summary line.
- You opened `index.html` from disk in Chrome or Edge, clicked through every screen with the fixture, and checked it against each mockup PNG. Say how you checked.
- The search in PLAN section 6 is clean for your files.
- Commit on your branch. Do **not** merge or push.
- Report back:
  - each decision you made that PLAN.md didn't cover, one line each
  - every place you differ from the mockup, and why
  - anything you couldn't do or didn't test
