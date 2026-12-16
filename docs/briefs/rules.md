# Brief: rules (worktree `.worktrees/rules`, branch `rules`)

> **Where you are:** your folder is `Hiring Stuck Project/.worktrees/rules`, a git worktree on branch `rules`. The folder two levels up is the **main** folder: never read code from it, edit it, or run git commands there. Work, test and commit only inside your own folder.

You are one of five Claude Code sessions building the stuck candidates tool in parallel. Your job is the **engine: decide, for every row, which group it lands in and why, and build each manager's list.** This is the heart of DEFINITION.md.

## Read first
1. `CLAUDE.md`: above all rule 1, never drop a row.
2. `DEFINITION.md`: all of it, especially "What stuck means", the groups table and decisions 1 to 14. Do not change this file. If a decision looks wrong or unclear, **stop and ask the user**.
3. `PLAN.md`: section 2, including rule 9 (all text cleaning comes from `src/normalize.js`), and section 4.2 (your interface, the Result shape, and the rules DEFINITION leaves to the build).
4. `test/expected/sample-2026-11-30.json`: the hand-checked answer. Your engine must reproduce it exactly. If you believe the answer is wrong, say which row and why, and ask. **Do not edit it, and never regenerate it from your code.**
5. `docs/mockups/png/03-check.png` and `04-send.png`: what your Result feeds.

## You own (and edit nothing else)
- `src/records.js`: row to raw record, exact copies, matching people, conflicts, also applied, same email with different names
- `src/classify.js`: status to stage, the score rule, dates to days, stuck-from, group, reason and action, very old
- `src/engine.js`: `run()`, the totals check, notes (from `src/messages.js`), manager lists and ordering
- `test/records.test.js`, `test/classify.test.js`, `test/engine.test.js`, `test/sample.test.js`

## You work in parallel with `reading`
`src/dates.js` and `src/columns.js` are being written at the same time, in another worktree.
- Do **not** write your own versions in their files.
- Code against the interface in PLAN 4.1 exactly: `parseDate`, `daysBetween`, `countDays`, `addCountedDays` and `mapColumns`.
- For your tests until the merge, put a minimal stand-in in `fixtures/stubs/reading-stub.js` (not under `test/`: Node runs every `.js` file there as a test). It should cover only the three sample formats, plus header mapping by exact name.
- Have your modules take these functions through the wrapper's dependencies, so the real files drop in at merge time. Mark the stub clearly; it is deleted at merge.
- `test/sample.test.js` feeds `run()` the sample. Split it with a simple `split(',')` (the sample has no quotes) until the real CSV reader arrives.

## Build, in this order, testing each before the next
1. `classify.js`: one test per row of the DEFINITION stage table. Also test:
   - the limit boundaries: exactly 2 days is not stuck, 3 is
   - stuck-from and coming up at the 7-day edge
   - the score rule
   - closed statuses
   - an unknown status, a missing status
   - every date problem
   - a date after `asOf`
   - working days mode
   - very old (more than 45 days)
2. `records.js`: compare people, jobs, statuses, managers and exact copies **only** with `normalizeKey`, `normalizeEmail` and `parseScore` from `src/normalize.js` (shared, already written and tested); store display values with `cleanDisplay`. Never write your own `trim().toLowerCase()`. Test each case in DEFINITION decision 11:
   - exact copies (including copies that differ only in spaces or email capitals)
   - conflicts: the newer date wins; on a tie the one further along; if still tied the later row; when one is undated, keep both
   - two jobs, with "also applied for" listing only kept applications
   - no email, matched by name and job
   - the same email with different names
   - no name and no email
3. `engine.js`: test:
   - the totals always balance, including for blank rows and set-aside rows
   - the "No manager" list goes to the office manager, and the per-job mode works
   - an unknown manager gets a list with `noEmailYet`
   - the order inside each list (PLAN 4.2)
   - every note kind appears when its case is present and not otherwise
   - the old-file note
   - fatal results: headers only (`messages.fatal.headersOnly`), and `mapColumns` fatals passed through
4. `test/sample.test.js`: compare **every** field in the golden file against `run()` at `asOf: '2026-11-30'`:
   - totals and set-aside rows
   - each record's group, days, stage, stuckFrom and flags
   - alsoApplied
   - each list's counts and the action and row order of `actNow`, `comingUp` and `needsCheck`
   - `notesMustInclude`
5. Speed: build a 100,000-row table in the test and check `run()` takes under 3 seconds. Avoid anything O(n²): use maps keyed by person and job.

## Done means
- `node --test` passes, including the full sample golden test. Paste the summary line.
- The search in PLAN section 6 is clean for your files.
- Commit on your branch. Do **not** merge or push.
- Report back:
  - each decision you made that PLAN.md didn't cover, one line each
  - anything in DEFINITION.md you found unclear
  - anything you couldn't do or didn't test
