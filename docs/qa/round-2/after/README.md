# QA round 2: the tester's scenarios, re-run on the fixed build

This folder is the proof for [../triage.md](../triage.md). Every scenario was re-run on 2026-12-19, after the fixes, with the same browser driver the tester used (`qa/qa-browse.js`). Chrome was used for all of them, and Edge too for the record scenarios (R3a, S17, R17). Paths on this computer are written as `<repo>`.

## What is here

| Files | What they are |
|---|---|
| `browser-<scenario>.log` | Every step the driver took, and what the page showed or stored. A line starting `>` is a step. |
| `<scenario>-downloads.txt` | What the run downloaded, read back in Node with `vendor/xlsx`: the spreadsheet's Lists sheet, its first line, the "List sent" cell of chosen rows, and the report's Sent lines. Only runs that downloaded something have one. |
| `cli-<scenario>.txt` | The command line's output and exit code for the same files. |
| `steps/<scenario>.json` | The steps exactly as they ran. |
| `steps/*.sh`, `steps/show.js` | The scripts that ran them and read the downloads back. They were run from the repo's folder. |
| `files/` | Two backup files from the tester's set that weren't in [../files/](../files/): `partial.json` and `bad-values.json`. |
| `*.png` | Screenshots: see below. |

## How the re-runs were made

- **The tester's own steps, as they ran them.** Each scenario's `steps.json` was copied from the tester's QA worktree. Only the paths to the tester's files changed, to the copies committed in [../files/](../files/). They are the same bytes (checked by MD5). The tester's `foreign.json` is committed as `S14-not-a-backup.json`.
- **Steps that a fix changed on purpose.** These are the only edits to the tester's steps:
  - **S2c, M13 and D3:** Check's Start over button is now `check-start-over`, since it saves typed emails first (R2-15). The steps press that button.
  - **D3:** the wait after the clock passes midnight is 62 seconds, not 1.5, because the page now checks the day once a minute (R2-19).
- **X27b:** X27b1 saves her details, then X27b2 fills the storage. They share one browser profile, as the tester ran them.
- **My own steps**, where the tester's steps can't show the fix:
  - **R2-3:** the tester's typing, then Save, to show the refusal.
  - **R11:** tick; untick and press Cancel; untick and press OK (R2-5).
  - **E5:** the tester's steps wait for a print tab, which no longer opens. Mine press the button, then check that a file came down and that no second tab opened (R2-7).
  - **S4:** shows the refusal message, which the tester's filter cut off (R2-9).
  - **F30, F3 and F3c:** the tester's F19 batch steps, with the notes-first workbook and their two F3 files.
- **Some logs end early.** The tester's F19 steps, and my F30, F3 and F3c, which copy them, end by pressing a spreadsheet button on Check. That button is only on Send, so these logs end with "Nothing to click". Everything the scenario checks comes before that step. F13 stops at "Change date" because the file is refused, as it was for the tester.
- **Left out: E8.** Its clipboard step fails in a headless browser with "Document is not focused". This is the driver, not the page. E8b shows the same list through the downloaded draft instead.

## Screenshots

Each pairs with the tester's "before" screenshot in [../evidence/](../evidence/).

| After | Before | What it shows |
|---|---|---|
| [P10-table.png](P10-table.png) | [P10-very-long-name-table.png](../evidence/P10-very-long-name-table.png) | Very long names, emails and jobs wrap inside their Candidates cells (R2-18). |
| [S1-long-company.png](S1-long-company.png) | [S1-long-company-header.png](../evidence/S1-long-company-header.png) | A very long company name wraps in the header (R2-18). |
| [R3a-send-dana.png](R3a-send-dana.png) | [R3a-send-screen-second-export.png](../evidence/R3a-send-screen-second-export.png) | After the second export, Dana's card says "Changed since it was sent: 3 new candidates" (R2-1). |
| [F3c-old-file-other-order.png](F3c-old-file-other-order.png) | | An old file whose dates all read either way: the warning names the newest date read day first, and offers "Read dates day first" (R2-8). |

## To run one again

From the repo's folder, with the tester's QA worktree at `.worktrees/qa-2`:

```
bash out/r2-after/rerun.sh R3a 9496 chrome
```

The copies in `steps/` are already pointed at the committed files, so a single scenario also runs straight from here:

```
node qa/qa-browse.js docs/qa/round-2/after/steps/R3a.json --port 9496 --out out/r3a
```
