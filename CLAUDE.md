# CLAUDE.md

This project turns a weekly Discovered export into one email per hiring manager listing the candidates who are stuck. The user is a non-technical office manager. She opens a page in her browser, drops in the file, checks a summary, and sends the emails herself.

Read these before doing anything:

- `docs/brief.md`: the assignment, as the customer and the reviewers wrote it.
- `DEFINITION.md`: what the tool must do, what "stuck" means, and every decision with its reason.
- `PLAN.md`: how the project is built. It does not exist yet; the first job is to propose it.

## How we work

1. **Plan before code.** Propose a plan and wait for approval before writing any code. Once approved, save it as `PLAN.md` and commit it.
2. **Work in parallel where it is safe.** The build is split across separate Claude Code sessions in git worktrees. Each worktree owns its own files. Shared files change only in the main folder, and `PLAN.md` lists them once it exists.
3. **Small steps, each tested.** Finish one piece, run its tests, report, then move on.

## Rules that never bend

1. **Never drop a row.** Every row in the file ends in exactly one group (stuck, coming up, fine for now, needs a check, closed) or is set aside with a reason, such as an exact copy. If a row cannot be placed, it goes to "Needs a check". The totals must always add up to the rows read.
2. **Do not change `DEFINITION.md`.** If you think a decision is wrong or unclear, stop, say which one and why, and wait for an answer. Once `PLAN.md` is approved, the same applies to its interfaces.
3. **The page must work when opened straight from the computer.** No server and no install. Browsers block module scripts on pages opened this way, so no `import`, `export` or `type="module"`. Code must also run in Node, for tests and a command-line version.
4. **No network.** No CDN links, no requests to other sites, no fonts or analytics from the internet. Any outside library must be committed to the repository.
5. **No new dependencies without asking.** Tests use Node's built-in test runner: `node --test`.
6. **Handle dates carefully.** Keep dates as `YYYY-MM-DD` text inside the logic, and never read them with local-time getters such as `getDate()`, because time zones shift them by a day.
7. **Tests never use the real date.** Always pass the "as of" date explicitly.
8. **No silent failures.** A caught error becomes a problem the user can see, in plain English. Never an empty `catch`.
9. **Words the user sees are plain English.** Short sentences that say what the tool found, what it did, and what she can do. No codes, stack traces or jargon on screen.

## When you work in a worktree

- Edit only the files your brief says you own.
- If you need a change in a file you do not own, or in a shared file, stop and ask.

## Before you say "done"

- Run `node --test` and paste the summary line.
- List, one line each, any decision you made that the plan did not cover.
- List anything you could not do or did not test.

## Style

- Small functions named for what they do. Comments only where the reason is not obvious.
- Keep each file under about 400 lines.
- Match the design mockups for the screens: colors, spacing and wording. Screenshots are given in the briefs that need them.
