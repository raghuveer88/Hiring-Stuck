# Stuck candidates

Turns the weekly Discovered export into one short email per hiring manager: who is stuck, why, for how many days, and what to do next.

> **Status:** being built. This README is finished at the end of the build (see `PLAN.md`, section 5).

## For the office manager
1. Open `index.html` (double-click it). Nothing to install, and your file never leaves your computer.
2. Drop this week's export from Discovered onto the page.
3. Check the summary, then copy each manager's email into your email app and send it.

## For reviewers
- What "stuck" means, and every decision: `DEFINITION.md`
- How it is built: `PLAN.md`
- Run the tests: `node --test` (Node 18 or newer, nothing to install)
- Run it on the sample: `node bin/stuck.js samples/discovered-sample.csv --as-of 2026-11-30`
